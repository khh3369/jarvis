package com.pickle.jarvis

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.ContactsContract
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.util.Locale

/**
 * v1.6.1 — 전화가 오면 누구인지 소리로 알려 줍니다.
 *
 * RINGING 방송 → 연락처 이름 조회(ContactsContract.PhoneLookup) → TTS 안내
 * → 알림 + 앱 기록(앱을 열면 알파 홈에서 확인).
 */
class CallAnnouncerReceiver : android.content.BroadcastReceiver() {

    override fun onReceive(context: Context, intent: android.content.Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
        if (state != TelephonyManager.EXTRA_STATE_RINGING) return
        if (!AppPrefs.callAnnounce(context)) return
        if (!shouldAnnounce()) return

        val number = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER).orEmpty()
        val name = lookupName(context, number)
        val spoken = when {
            !name.isNullOrBlank() -> "${name}님에게 전화가 왔습니다."
            number.isNotBlank() -> "모르는 번호, 끝자리 ${number.takeLast(4)}로 전화가 왔습니다."
            else -> "전화가 왔습니다."
        }

        announce(context, spoken)
        notifyCall(context, name, number)

        try {
            AppPrefs.pushEvent(context, JSONObject()
                .put("type", "call")
                .put("name", name ?: "")
                .put("number", maskNumber(number))
                .put("text", spoken)
                .put("at", System.currentTimeMillis()))
        } catch (e: Exception) {
            // 기록 실패는 조용히 넘어갑니다 (안내 자체는 이미 했습니다)
        }
    }

    private fun lookupName(context: Context, number: String): String? {
        if (number.isBlank()) return null
        return try {
            val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
            context.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
                null, null, null
            )?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (e: SecurityException) {
            null        // 연락처 권한이 없으면 '모르는 번호'로 안내합니다
        } catch (e: Exception) {
            null
        }
    }

    private fun maskNumber(number: String): String =
        if (number.length >= 7) number.take(3) + "-****-" + number.takeLast(4) else number

    private fun announce(context: Context, text: String) {
        var tts: TextToSpeech? = null
        try {
            tts = TextToSpeech(context.applicationContext) { status ->
                if (status != TextToSpeech.SUCCESS) { tts?.shutdown(); return@TextToSpeech }
                val t = tts ?: return@TextToSpeech
                try {
                    val r = t.setLanguage(Locale.KOREAN)
                    if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                        t.setLanguage(Locale.getDefault())
                    }
                    t.setSpeechRate(1.0f)
                    t.setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ASSISTANT)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                    )
                    t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(utteranceId: String?) {}
                        override fun onDone(utteranceId: String?) { t.stop(); t.shutdown() }
                        @Deprecated("Deprecated in Java")
                        override fun onError(utteranceId: String?) { t.shutdown() }
                    })
                    t.speak(text, TextToSpeech.QUEUE_FLUSH, null, "alpha-call")
                } catch (e: Exception) {
                    t.shutdown()
                }
            }
        } catch (e: Exception) {
            try { tts?.shutdown() } catch (e2: Exception) {}
        }
    }

    private fun notifyCall(context: Context, name: String?, number: String) {
        try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                nm.createNotificationChannel(
                    NotificationChannel(CH_CALL, "전화 수신 안내", NotificationManager.IMPORTANCE_HIGH).apply {
                        description = "누구에게 전화가 왔는지 알려 줍니다"
                        setSound(null, null)
                    }
                )
            }
            val title = if (!name.isNullOrBlank()) "$name 님에게 전화가 왔습니다" else "모르는 번호로 전화가 왔습니다"
            val body = if (number.isNotBlank()) maskNumber(number) else "번호를 읽을 수 없습니다 (통화 기록 권한 확인)"
            val n = NotificationCompat.Builder(context, CH_CALL)
                .setSmallIcon(android.R.drawable.sym_action_call)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)
                .build()
            if (hasNotifyPermission(context)) nm.notify(NOTIFY_CALL, n)
        } catch (e: Exception) {
            // 알림이 막혀 있어도 TTS 안내는 이미 했습니다
        }
    }

    companion object {
        const val CH_CALL = "alpha_calls"
        const val NOTIFY_CALL = 7001

        /* 매니페스트 리시버와 런타임 리시버가 둘 다 받을 수 있어 한 번만 안내합니다 */
        @Volatile
        private var lastAnnounceAt = 0L

        fun shouldAnnounce(): Boolean {
            val now = System.currentTimeMillis()
            if (now - lastAnnounceAt < 4000) return false
            lastAnnounceAt = now
            return true
        }

        fun hasNotifyPermission(context: Context): Boolean =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) ==
                    android.content.pm.PackageManager.PERMISSION_GRANTED
            } else true
    }
}
