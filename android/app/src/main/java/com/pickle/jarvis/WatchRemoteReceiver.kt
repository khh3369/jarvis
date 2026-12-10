package com.pickle.jarvis

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.RemoteInput

/**
 * v1.6.1 — 갤럭시 워치 울트라 리모컨 (Wear OS 알림, 별도 워치 앱 없이 동작).
 *
 * 폰에 뜬 알림이 시계로 미러링되고, 시계에서 "알파에게 말하기"를 누르면
 * RemoteInput 의 음성이 이 리시버로 들어옵니다. 앱을 깨워 알파에게 넘기고,
 * 결과는 다시 시계 알림으로 돌려줍니다.
 */
class WatchRemoteReceiver : android.content.BroadcastReceiver() {

    override fun onReceive(context: Context, intent: android.content.Intent) {
        val results = RemoteInput.getResultsFromIntent(intent)
        val text = results?.getCharSequence(WatchRemote.KEY_VOICE)?.toString()?.trim().orEmpty()
        if (text.isBlank()) return

        AppPrefs.setWatchCommand(context, text)
        WatchRemote.reply(context, "⌚ 지시를 받았습니다", text, pending = true)

        val open = Intent(context, MainActivity::class.java).apply {
            action = WatchRemote.ACTION_COMMAND
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("text", text)
        }
        try { context.startActivity(open) } catch (e: Exception) {
            // 앱을 열 수 없어도 명령은 저장해 두었습니다 (다음 실행 때 처리)
        }
    }
}

object WatchRemote {
    const val ACTION_COMMAND = "com.pickle.jarvis.WATCH_COMMAND"
    const val KEY_VOICE = "alpha_watch_voice"
    const val CH = "alpha_watch"
    const val NOTIFY_ID = 7002
    const val NOTIFY_RESULT = 7003

    private fun channel(context: Context, id: String, name: String, importance: Int) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(NotificationChannel(id, name, importance).apply {
            description = "알파에게 말로 지시하고 결과를 받습니다"
        })
    }

    /** 시계에서 말할 수 있는 리모컨 알림 */
    fun show(context: Context) {
        try {
            channel(context, CH, "워치 리모컨", NotificationManager.IMPORTANCE_HIGH)
            if (!CallAnnouncerReceiver.hasNotifyPermission(context)) return

            val voice = RemoteInput.Builder(KEY_VOICE)
                .setLabel("알파에게 말로 지시")
                .build()

            val replyIntent = Intent(context, WatchRemoteReceiver::class.java).apply {
                action = ACTION_COMMAND
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
            val pi = PendingIntent.getBroadcast(context, 7101, replyIntent, flags)

            val openIntent = Intent(context, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            val openPi = PendingIntent.getActivity(
                context, 7102, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            )

            val action = NotificationCompat.Action.Builder(
                android.R.drawable.ic_btn_speak_now, "🎙️ 알파에게 말하기", pi
            ).addRemoteInput(voice).build()

            val b = NotificationCompat.Builder(context, CH)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("⌚ 알파 리모컨")
                .setContentText("시계에서 말로 지시하세요")
                .setStyle(NotificationCompat.BigTextStyle()
                    .bigText("시계에서 ‘알파에게 말하기’를 눌러 말하면, 알파가 처리해 결과를 시계로 보내 드립니다. 예: “오늘 할 일 정리해줘”"))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setOnlyAlertOnce(true)
                .setContentIntent(openPi)
                .addAction(action)

            // Wear OS: 시계에서 바로 말할 수 있게 인라인 표시
            b.extend(
                NotificationCompat.WearableExtender()
                    .addAction(action)
            )

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIFY_ID, b.build())
        } catch (e: Exception) {
            // 알림을 못 띄워도 앱은 계속 동작합니다
        }
    }

    fun hide(context: Context) {
        try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(NOTIFY_ID)
            nm.cancel(NOTIFY_RESULT)
        } catch (e: Exception) {}
    }

    /** 결과를 시계로 (처리 중이면 pending, 끝나면 답변) */
    fun reply(context: Context, title: String, body: String, pending: Boolean) {
        try {
            channel(context, CH, "워치 리모컨", NotificationManager.IMPORTANCE_HIGH)
            if (!CallAnnouncerReceiver.hasNotifyPermission(context)) return
            val openIntent = Intent(context, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            val openPi = PendingIntent.getActivity(
                context, 7103, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or
                    (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0)
            )
            val b = NotificationCompat.Builder(context, if (pending) CH else CH)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle(title)
                .setContentText(if (body.length > 120) body.take(120) + "…" else body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(!pending)
                .setContentIntent(openPi)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(if (pending) NOTIFY_ID else NOTIFY_RESULT, b.build())
        } catch (e: Exception) {}
    }
}
