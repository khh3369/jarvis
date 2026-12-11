package com.pickle.jarvis

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit

/**
 * v1.6.3 — 📚 지식 도서관 백그라운드 수집기.
 *
 * 앱을 닫아도 하루 1회 arXiv·Google News 공개 피드를 실제로 받아
 * 기기(SharedPreferences "jarvis_tasks")에 '권(edition)'으로 쌓아 둡니다.
 * 앱을 열면 웹의 tasks.js 가 consumeTaskResults() 로 가져가 지식 도서관에 병합합니다.
 *
 * 웹은 CORS 때문에 rss2json(공개 RSS 변환)을 거칩니다. 네이티브는 XML 을 직접 받아도
 * 되지만, 웹과 '같은 경로'로 받아 내용이 어긋나지 않게 같은 변환기를 씁니다.
 */
class KnowledgeWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {

    companion object {
        const val UNIQUE = "jarvis-knowledge-daily"
        const val PREFS = "jarvis_tasks"
        private const val CHANNEL = "jarvis_knowledge"
        private val ARXIV = "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=12"
        private val NEWS = "https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko"

        fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

        /** HH:MM 까지 남은 밀리초(오늘이 지났으면 내일). */
        fun delayUntil(hour: Int, minute: Int): Long {
            val now = Calendar.getInstance()
            val next = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (next.timeInMillis <= now.timeInMillis) next.add(Calendar.DAY_OF_YEAR, 1)
            return next.timeInMillis - now.timeInMillis
        }

        fun schedule(context: Context, hour: Int, minute: Int) {
            val req = PeriodicWorkRequestBuilder<KnowledgeWorker>(24, TimeUnit.HOURS)
                .setInitialDelay(delayUntil(hour, minute), TimeUnit.MILLISECONDS)
                .setConstraints(
                    Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED)
                        .build()
                )
                .build()
            WorkManager.getInstance(context)
                .enqueueUniquePeriodicWork(UNIQUE, ExistingPeriodicWorkPolicy.UPDATE, req)
            prefs(context).edit()
                .putBoolean("scheduled", true)
                .putInt("hour", hour)
                .putInt("minute", minute)
                .apply()
        }

        fun cancel(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(UNIQUE)
            prefs(context).edit().putBoolean("scheduled", false).apply()
        }

        fun runNow(context: Context) {
            val req = OneTimeWorkRequestBuilder<KnowledgeWorker>()
                .setConstraints(
                    Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
                ).build()
            WorkManager.getInstance(context)
                .enqueueUniqueWork("$UNIQUE-now", ExistingWorkPolicy.REPLACE, req)
        }
    }

    override fun doWork(): Result {
        val p = prefs(applicationContext)
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.KOREA).apply {
            timeZone = TimeZone.getTimeZone("Asia/Seoul")
        }.format(Date())
        val nowIso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.KOREA).apply {
            timeZone = TimeZone.getTimeZone("Asia/Seoul")
        }.format(Date())

        var ok = false
        val made = JSONArray()

        try {
            val items = fetchFeed(ARXIV, 12)
            if (items.length() > 0) {
                made.put(edition("ai-papers", "AI 논문", "📄", "AI 논문 · 백그라운드 수집", "arXiv cs.AI·cs.CL·cs.LG 최신 (앱이 닫힌 동안 받음)", today, nowIso, items))
                ok = true
            }
        } catch (e: Exception) { }

        try {
            val items = fetchFeed(NEWS, 14)
            if (items.length() > 0) {
                made.put(edition("current-affairs", "시사상식", "📰", "시사상식 · 백그라운드 헤드라인", "Google News 주요 뉴스 (앱이 닫힌 동안 받음)", today, nowIso, items))
                ok = true
            }
        } catch (e: Exception) { }

        if (!ok) {
            p.edit().putLong("lastFailAt", System.currentTimeMillis()).apply()
            return Result.retry()
        }

        /* 같은 분야·같은 날짜는 덮어씁니다(중복 방지). */
        val pending = try { JSONObject(p.getString("pending", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
        for (i in 0 until made.length()) {
            val ed = made.getJSONObject(i)
            pending.put(ed.getString("field") + "|" + ed.getString("date"), ed)
        }
        p.edit()
            .putString("pending", pending.toString())
            .putLong("lastRunAt", System.currentTimeMillis())
            .putInt("pendingCount", pending.length())
            .apply()

        notifyDone(made.length())
        return Result.success()
    }

    private fun edition(field: String, fieldName: String, emoji: String, title: String, subtitle: String,
                        date: String, checkedAt: String, items: JSONArray): JSONObject {
        val o = JSONObject()
        o.put("schema", 1)
        o.put("field", field)
        o.put("fieldName", fieldName)
        o.put("emoji", emoji)
        o.put("date", date)
        o.put("title", title)
        o.put("subtitle", subtitle)
        o.put("summary", "앱이 닫힌 동안 백그라운드(WorkManager)에서 받아 둔 " + items.length() + "건입니다. 앱을 열면 지식 도서관에 자동 반영됩니다.")
        o.put("tags", JSONArray().put("백그라운드").put("자동수집"))
        o.put("checkedAt", checkedAt)
        o.put("sections", JSONArray())
        o.put("items", items)
        o.put("sources", JSONArray())
        o.put("limits", "헤드라인·제목만 받았습니다. 원문에서 확인하세요.")
        o.put("live", true)
        o.put("library", true)
        o.put("background", true)
        return o
    }

    /** rss2json 을 거쳐 items [{title, meta, url, published, note}] 로. */
    private fun fetchFeed(feed: String, count: Int): JSONArray {
        val url = "https://api.rss2json.com/v1/api.json?rss_url=" +
            URLEncoder.encode(feed, "UTF-8") + "&count=" + count
        val text = httpGet(url)
        val root = JSONObject(text)
        if (root.optString("status") != "ok") return JSONArray()
        val arr = root.optJSONArray("items") ?: return JSONArray()
        val out = JSONArray()
        for (i in 0 until arr.length()) {
            val it = arr.optJSONObject(i) ?: continue
            val title = it.optString("title").replace(Regex("\\s+"), " ").trim()
            if (title.isEmpty()) continue
            val pub = it.optString("pubDate").take(10)
            val o = JSONObject()
            o.put("title", title)
            o.put("meta", (it.optString("author").ifBlank { "공개 피드" }) + " · " + pub + " · 백그라운드")
            o.put("url", it.optString("link"))
            o.put("published", pub)
            o.put("note", "누르면 AI가 한국어로 정리합니다.")
            out.put(o)
        }
        return out
    }

    private fun httpGet(url: String): String {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 20000
        conn.requestMethod = "GET"
        conn.setRequestProperty("User-Agent", "JarvisOne/1.6.4 (Android)")
        try {
            if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
            return conn.inputStream.bufferedReader().use(BufferedReader::readText)
        } finally {
            conn.disconnect()
        }
    }

    private fun notifyDone(n: Int) {
        try {
            val mgr = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (mgr.getNotificationChannel(CHANNEL) == null) {
                    mgr.createNotificationChannel(
                        NotificationChannel(CHANNEL, "지식 도서관 업데이트", NotificationManager.IMPORTANCE_LOW)
                    )
                }
            }
            val nm = NotificationCompat.Builder(applicationContext, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("📚 지식 도서관 · 오늘의 지식이 도착했습니다")
                .setContentText("새 권 " + n + "개 · 알파를 열면 자동 반영됩니다")
                .setAutoCancel(true)
                .build()
            mgr.notify(7711, nm)
        } catch (e: Exception) { }
    }
}
