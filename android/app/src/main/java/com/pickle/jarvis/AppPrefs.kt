package com.pickle.jarvis

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * v1.6.1 — 가벼운 설정·이벤트 보관소.
 * WebView 저장소와 별개로 두어, 리시버(전화·워치)가 앱을 깨우지 않고도 읽고 씁니다.
 */
object AppPrefs {
    private const val NAME = "alpha_prefs_v161"
    private const val KEY_CALL = "callAnnounce"
    private const val KEY_WATCH = "watchRemote"
    private const val KEY_EVENTS = "events"
    private const val KEY_WATCH_CMD = "watchCommand"
    private const val KEY_WATCH_RESULT = "watchResult"

    private fun sp(c: Context): SharedPreferences =
        c.applicationContext.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    fun callAnnounce(c: Context): Boolean = sp(c).getBoolean(KEY_CALL, false)
    fun setCallAnnounce(c: Context, on: Boolean) = sp(c).edit().putBoolean(KEY_CALL, on).apply()

    fun watchRemote(c: Context): Boolean = sp(c).getBoolean(KEY_WATCH, false)
    fun setWatchRemote(c: Context, on: Boolean) = sp(c).edit().putBoolean(KEY_WATCH, on).apply()

    /** 알림에서 온 지시 — 앱이 아직 안 떠 있어도 잃지 않게 */
    fun setWatchCommand(c: Context, text: String) = sp(c).edit().putString(KEY_WATCH_CMD, text).apply()
    fun takeWatchCommand(c: Context): String? {
        val v = sp(c).getString(KEY_WATCH_CMD, null)
        if (v != null) sp(c).edit().remove(KEY_WATCH_CMD).apply()
        return v
    }

    /** 앱이 만든 결과 — 워치 알림으로 돌려줄 때 */
    fun setWatchResult(c: Context, text: String) = sp(c).edit().putString(KEY_WATCH_RESULT, text).apply()
    fun takeWatchResult(c: Context): String? {
        val v = sp(c).getString(KEY_WATCH_RESULT, null)
        if (v != null) sp(c).edit().remove(KEY_WATCH_RESULT).apply()
        return v
    }

    /** 전화 수신 기록 — 앱이 열릴 때 한 번에 가져갑니다 (최근 20건) */
    @Synchronized
    fun pushEvent(c: Context, event: JSONObject) {
        val p = sp(c)
        val arr = try { JSONArray(p.getString(KEY_EVENTS, "[]")) } catch (e: Exception) { JSONArray() }
        arr.put(event)
        val trimmed = JSONArray()
        val start = if (arr.length() > 20) arr.length() - 20 else 0
        for (i in start until arr.length()) trimmed.put(arr.get(i))
        p.edit().putString(KEY_EVENTS, trimmed.toString()).apply()
    }

    @Synchronized
    fun takeEvents(c: Context): String {
        val p = sp(c)
        val raw = p.getString(KEY_EVENTS, "[]") ?: "[]"
        p.edit().remove(KEY_EVENTS).apply()
        return raw
    }
}
