package com.pickle.jarvis

import android.content.Context
import android.content.SharedPreferences
import android.os.Build

/**
 * v1.6.1 — 가벼운 설정·이벤트 보관소.
 * WebView 저장소와 별개로 두어, 리시버(워치)가 앱을 깨우지 않고도 읽고 씁니다.
 * v1.6.4 — 전화 수신 안내를 걷어내면서 통화 기록 보관(pushEvent/takeEvents)을 지웠습니다.
 */
object AppPrefs {
    private const val NAME = "alpha_prefs_v161"
    private const val KEY_WATCH = "watchRemote"
    private const val KEY_WATCH_CMD = "watchCommand"
    private const val KEY_WATCH_RESULT = "watchResult"

    private fun sp(c: Context): SharedPreferences =
        c.applicationContext.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    fun watchRemote(c: Context): Boolean = sp(c).getBoolean(KEY_WATCH, false)
    fun setWatchRemote(c: Context, on: Boolean) = sp(c).edit().putBoolean(KEY_WATCH, on).apply()

    /** 알림을 띄울 수 있는지 (Android 13+ 는 POST_NOTIFICATIONS 승인 필요) */
    fun canNotify(c: Context): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
        } else true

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
}
