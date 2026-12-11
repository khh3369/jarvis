package com.pickle.jarvis

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * JARVIS ONE — 통합 WebView 껍데기.
 *
 * https://appassets.androidplatform.net/assets/www/index.html 로 엽니다.
 *  - file:// 은 Origin 이 null 이라 API CORS 가 막히므로 appassets(https) 출처를 씁니다.
 *  - 카메라·마이크 권한, 사진 선택/촬영(onShowFileChooser)
 *  - 다른 앱에서 공유(ACTION_SEND)한 글·사진을 앱 입력창으로
 *  - 최종 결과 저장(AndroidBridge.saveText / saveFile)
 *  - 음성 인식(RecognizerIntent)·읽어주기(TTS)
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val assetHost = "appassets.androidplatform.net"

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingShareJson: String? = null
    /* v1.6.1 — 워치에서 온 지시 · 전화 수신 기록 */
    private var pendingWatch: String? = null
    private var lastCallCount = 0

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var speechRate = 1.0f

    private var pendingSaveContent: String? = null
    private var pendingSaveName: String? = null
    private val SAVE_REQUEST = 4302

    /* v1.6.3 — 💾 설치된 앱 APK 내보내기 */
    private var pendingApkFile: File? = null
    private val APK_REQUEST = 4402

    private val photoLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val cb = filePathCallback
        filePathCallback = null
        if (cb == null) return@registerForActivityResult
        if (result.resultCode == Activity.RESULT_OK) {
            val uri = result.data?.data ?: cameraUri
            cb.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        } else {
            cb.onReceiveValue(null)
        }
        cameraUri = null
    }

    private val speechLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val text = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!text.isNullOrBlank()) sendSpeech(text, null) else sendSpeech("", "음성을 알아듣지 못했습니다.")
        } else {
            sendSpeech("", null)
        }
    }

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        val req = pendingPermissionRequest
        pendingPermissionRequest = null
        if (req != null) {
            val missing = req.resources.filter { res ->
                when (res) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> !granted(Manifest.permission.CAMERA)
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> !granted(Manifest.permission.RECORD_AUDIO)
                    else -> false
                }
            }
            if (missing.isEmpty()) req.grant(req.resources) else req.deny()
        }
        if (grants.values.any { !it }) {
            Toast.makeText(this, "권한이 꺼져 있습니다. 설정 > 앱 > JARVIS ONE 에서 허용할 수 있습니다.", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        webView = WebView(this)
        webView.setBackgroundColor(Color.parseColor("#F7F7F5"))
        setContentView(webView)

        configure()
        setupTts()
        requestStartupPermissions()
        handleShare(intent)
        handleWatch(intent)
        if (AppPrefs.watchRemote(this)) WatchRemote.show(this)
        registerCallReceiver()
        setupBack()

        webView.loadUrl("https://$assetHost/assets/www/index.html")
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configure() {
        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.allowContentAccess = true
        s.allowFileAccess = false
        s.loadsImagesAutomatically = true
        s.mediaPlaybackRequiresUserGesture = false
        s.javaScriptCanOpenWindowsAutomatically = true
        s.setSupportMultipleWindows(false)
        s.setSupportZoom(false)
        s.builtInZoomControls = false
        s.displayZoomControls = false
        s.useWideViewPort = true
        s.loadWithOverviewMode = true
        s.cacheMode = WebSettings.LOAD_DEFAULT
        s.userAgentString = s.userAgentString + " JarvisOneApp/1.6.3"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        }

        webView.addJavascriptInterface(Bridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (url.host != assetHost) return null
                val path = assetPathFor(url.path ?: "") ?: return null
                return try {
                    val stream = assets.open(path, android.content.res.AssetManager.ACCESS_STREAMING)
                    val mime = mimeFor(path)
                    val enc = if (mime.startsWith("text/") || mime == "application/javascript" ||
                        mime == "application/json" || mime == "image/svg+xml") "UTF-8" else null
                    WebResourceResponse(mime, enc, stream).apply {
                        responseHeaders = mapOf("Cache-Control" to "no-cache")
                    }
                } catch (e: Exception) {
                    null
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == assetHost) return false
                val scheme = url.scheme ?: ""
                if (scheme == "file" || scheme == "about" || scheme == "javascript" || scheme == "data") return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (e: Exception) {
                    false
                }
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                applyBars(isDark = false)
                Handler(Looper.getMainLooper()).postDelayed({
                    deliverPendingShare()
                    deliverPendingWatch()
                    deliverCalls()
                }, 400)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val missing = mutableListOf<String>()
                    for (res in request.resources) {
                        if (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE && !granted(Manifest.permission.CAMERA)) missing.add(Manifest.permission.CAMERA)
                        if (res == PermissionRequest.RESOURCE_AUDIO_CAPTURE && !granted(Manifest.permission.RECORD_AUDIO)) missing.add(Manifest.permission.RECORD_AUDIO)
                    }
                    if (missing.isEmpty()) request.grant(request.resources)
                    else {
                        pendingPermissionRequest = request
                        permissionLauncher.launch(missing.toTypedArray())
                    }
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (pendingPermissionRequest === request) pendingPermissionRequest = null
            }

            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                cameraUri = null
                val content = Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "*/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val chooser = Intent.createChooser(content, "사진 · 파일")
                val camera = cameraIntent()
                if (camera != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
                return try {
                    photoLauncher.launch(chooser)
                    true
                } catch (e: ActivityNotFoundException) {
                    filePathCallback = null
                    Toast.makeText(this@MainActivity, "사진 선택 앱을 찾지 못했습니다", Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }
    }

    private fun cameraIntent(): Intent? {
        if (!granted(Manifest.permission.CAMERA)) return null
        return try {
            val dir = File(filesDir, "captures").apply { mkdirs() }
            val file = File(dir, "capture_" + System.currentTimeMillis() + ".jpg")
            val uri = FileProvider.getUriForFile(this, packageName + ".fileprovider", file)
            cameraUri = uri
            Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                clipData = ClipData.newRawUri("jarvis_capture", uri)
            }
        } catch (e: Exception) {
            null
        }
    }

    /* ------------------------------------------------ 공유 받기 */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleShare(intent)
        handleWatch(intent)
        deliverPendingShare()
        deliverPendingWatch()
    }

    private fun handleShare(intent: Intent?) {
        if (intent == null) return
        if (intent.action != Intent.ACTION_SEND) return
        try {
            val obj = JSONObject()
            val text = intent.getStringExtra(Intent.EXTRA_TEXT)
            if (!text.isNullOrBlank()) obj.put("text", text)
            val uri = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            else @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_STREAM)
            if (uri != null) {
                val mime = contentResolver.getType(uri) ?: "image/*"
                if (mime.startsWith("image/")) {
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    if (bytes != null && bytes.size < 6 * 1024 * 1024) {
                        obj.put("image", "data:$mime;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP))
                        obj.put("name", "공유한 사진")
                    }
                }
            }
            if (obj.length() > 0) pendingShareJson = obj.toString()
        } catch (e: Exception) {
            // 무시
        }
    }

    private fun deliverPendingShare() {
        val json = pendingShareJson ?: return
        pendingShareJson = null
        webView.evaluateJavascript("window.__jvShare && window.__jvShare($json)", null)
    }

    /* ------------------------------------------------ ⌚ 워치 리모컨 (v1.6.1) */
    private fun handleWatch(intent: Intent?) {
        if (intent == null) return
        val text = intent.getStringExtra("text")
        val fromAction = intent.action == WatchRemote.ACTION_COMMAND
        val stored = AppPrefs.takeWatchCommand(this)
        val cmd = when {
            !text.isNullOrBlank() -> text
            !stored.isNullOrBlank() -> stored
            else -> null
        }
        if (cmd != null) pendingWatch = cmd
        if (fromAction) intent.action = Intent.ACTION_MAIN
    }

    private fun deliverPendingWatch() {
        val cmd = pendingWatch ?: return
        pendingWatch = null
        val obj = JSONObject().put("text", cmd).put("at", System.currentTimeMillis())
        webView.post { webView.evaluateJavascript("window.__alphaRemote && window.__alphaRemote(" + obj.toString() + ")", null) }
    }

    private fun deliverCalls() {
        val raw = AppPrefs.takeEvents(this)
        if (raw.isBlank() || raw == "[]") return
        try {
            val js = "window.__alphaCallEvent && window.__alphaCallEvent(" + JSONObject.quote(raw) + ")"
            webView.post { webView.evaluateJavascript(js, null) }
        } catch (e: Exception) {}
    }

    /* 앱이 떠 있는 동안은 런타임 리시버로 한 번 더 받습니다 (기기·OS 편차 대비) */
    private var callReceiver: CallAnnouncerReceiver? = null
    private fun registerCallReceiver() {
        try {
            if (callReceiver != null) return
            val r = CallAnnouncerReceiver()
            val f = android.content.IntentFilter(android.telephony.TelephonyManager.ACTION_PHONE_STATE_CHANGED)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(r, f, android.content.Context.RECEIVER_EXPORTED)
            } else {
                @Suppress("DEPRECATION")
                registerReceiver(r, f)
            }
            callReceiver = r
        } catch (e: Exception) {
            callReceiver = null
        }
    }

    private fun requestCallPermissions() {
        val needed = mutableListOf<String>()
        if (!granted(Manifest.permission.READ_PHONE_STATE)) needed.add(Manifest.permission.READ_PHONE_STATE)
        if (!granted(Manifest.permission.READ_CALL_LOG)) needed.add(Manifest.permission.READ_CALL_LOG)
        if (!granted(Manifest.permission.READ_CONTACTS)) needed.add(Manifest.permission.READ_CONTACTS)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (needed.isNotEmpty()) {
            try { permissionLauncher.launch(needed.toTypedArray()) } catch (e: Exception) {}
        }
    }

    private fun callStateJson(): String {
        val o = JSONObject()
        o.put("enabled", AppPrefs.callAnnounce(this))
        o.put("phone", granted(Manifest.permission.READ_PHONE_STATE))
        o.put("callLog", granted(Manifest.permission.READ_CALL_LOG))
        o.put("contacts", granted(Manifest.permission.READ_CONTACTS))
        o.put("notify", CallAnnouncerReceiver.hasNotifyPermission(this))
        o.put("watch", AppPrefs.watchRemote(this))
        return o.toString()
    }

    /* ------------------------------------------------ 음성 · TTS */
    private fun setupTts() {
        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val res = tts?.setLanguage(Locale.KOREAN)
                ttsReady = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED
                if (!ttsReady) { tts?.setLanguage(Locale.getDefault()); ttsReady = true }
                tts?.setSpeechRate(speechRate)
            }
        }
    }

    private fun requestStartupPermissions() {
        val needed = mutableListOf<String>()
        if (!granted(Manifest.permission.CAMERA)) needed.add(Manifest.permission.CAMERA)
        if (!granted(Manifest.permission.RECORD_AUDIO)) needed.add(Manifest.permission.RECORD_AUDIO)
        if (needed.isNotEmpty()) permissionLauncher.launch(needed.toTypedArray())
    }

    private fun sendSpeech(text: String, error: String?) {
        val obj = JSONObject()
        obj.put("text", text)
        obj.put("final", true)
        if (error != null) obj.put("error", error)
        val js = "window.__jvOnSpeech && window.__jvOnSpeech(" + obj.toString() + ")"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private fun startListening() {
        if (!granted(Manifest.permission.RECORD_AUDIO)) {
            sendSpeech("", "마이크 권한을 허용해 주세요.")
            permissionLauncher.launch(arrayOf(Manifest.permission.RECORD_AUDIO))
            return
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "무엇을 도와드릴까요?")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        }
        try { speechLauncher.launch(intent) } catch (e: ActivityNotFoundException) {
            sendSpeech("", "이 기기에서 음성 인식 앱을 찾지 못했습니다.")
        }
    }

    private fun speakNative(text: String) {
        if (text.isBlank()) return
        if (!ttsReady) { Toast.makeText(this, "음성 엔진을 준비 중입니다", Toast.LENGTH_SHORT).show(); return }
        tts?.stop()
        tts?.setSpeechRate(speechRate)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "jarvis-utterance")
    }

    /* ------------------------------------------------ 상태바 */
    private fun applyBars(isDark: Boolean) {
        val bg = Color.parseColor(if (isDark) "#0E1012" else "#F7F7F5")
        window.statusBarColor = bg
        window.navigationBarColor = bg
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            var flags = window.decorView.systemUiVisibility
            flags = if (isDark) flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
            else flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags = if (isDark) flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
                else flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            }
            window.decorView.systemUiVisibility = flags
        }
    }

    private fun setupBack() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("(window.__jvBack && window.__jvBack()) ? 1 : 0") { r ->
                    if (r != "1") moveTaskToBack(true)
                }
            }
        })
    }

    private fun granted(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == SAVE_REQUEST) {
            val content = pendingSaveContent ?: ""
            val name = pendingSaveName ?: "jarvis-one.txt"
            pendingSaveContent = null
            pendingSaveName = null
            if (resultCode != RESULT_OK || data?.data == null) {
                Toast.makeText(this, "저장을 취소했습니다", Toast.LENGTH_SHORT).show()
                return
            }
            try {
                contentResolver.openOutputStream(data.data!!)?.use { out ->
                    out.write(content.toByteArray(Charsets.UTF_8)); out.flush()
                }
                Toast.makeText(this, "💾 $name 저장 완료", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(this, "저장하지 못했습니다: ${e.message}", Toast.LENGTH_LONG).show()
            }
            return
        }
        if (requestCode == APK_REQUEST) {
            val f = pendingApkFile
            pendingApkFile = null
            if (resultCode != RESULT_OK || data?.data == null || f == null) {
                Toast.makeText(this, "내보내기를 취소했습니다", Toast.LENGTH_SHORT).show()
                f?.delete()
                return
            }
            try {
                contentResolver.openOutputStream(data.data!!)?.use { out ->
                    f.inputStream().use { input -> input.copyTo(out) }
                    out.flush()
                }
                Toast.makeText(this, "💾 ${f.name} 저장 완료 (${f.length() / 1024 / 1024}MB)", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(this, "저장하지 못했습니다: ${e.message}", Toast.LENGTH_LONG).show()
            } finally {
                f.delete()
            }
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    /** 웹에서 부르는 네이티브 기능 */
    inner class Bridge {
        /* ---------- v1.4.3: 열쇠 보관함 백업(WebView 저장소가 지워져도 살아남게) ---------- */

        /** 웹의 열쇠 보관함 JSON을 SharedPreferences 에 남겨 둡니다. */
        @JavascriptInterface
        fun saveVault(json: String) {
            try {
                if (json.length > 200000) return
                getSharedPreferences("jarvis_vault", MODE_PRIVATE).edit().putString("vault", json).apply()
            } catch (e: Exception) { }
        }

        /** 남겨 둔 열쇠 보관함 JSON. 없으면 빈 문자열. */
        @JavascriptInterface
        fun loadVault(): String {
            return try {
                getSharedPreferences("jarvis_vault", MODE_PRIVATE).getString("vault", "") ?: ""
            } catch (e: Exception) { "" }
        }

        @JavascriptInterface
        fun appVersion(): String = "1.6.3"

        @JavascriptInterface
        fun isApp(): Boolean = true

        @JavascriptInterface
        fun saveText(name: String, content: String): Boolean {
            return try {
                val safe = if (name.matches(Regex(".*\\.(md|txt|html|json|csv)$", RegexOption.IGNORE_CASE))) name else "$name.txt"
                pendingSaveContent = content
                pendingSaveName = safe
                val mime = when {
                    safe.endsWith(".html", true) -> "text/html"
                    safe.endsWith(".md", true) -> "text/markdown"
                    safe.endsWith(".json", true) -> "application/json"
                    else -> "text/plain"
                }
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mime
                    putExtra(Intent.EXTRA_TITLE, safe)
                }
                runOnUiThread { startActivityForResult(intent, SAVE_REQUEST) }
                true
            } catch (e: Exception) {
                pendingSaveContent = null; pendingSaveName = null; false
            }
        }

        @JavascriptInterface
        fun saveFile(name: String, base64: String): Boolean = saveText(name, base64)

        /* ---------- v1.6.3: 💾 설치된 앱 APK 내보내기 ---------- */

        /**
         * 설치된 앱의 base.apk(+분할 APK)를 파일로 내보냅니다.
         * 분할 APK가 없으면 .apk, 있으면 base+split 을 묶은 .xapk 로 저장합니다.
         * 저장 위치는 사용자가 SAF 로 직접 고릅니다(다운로드 폴더 등).
         */
        @JavascriptInterface
        fun exportApk(pkg: String): String {
            val o = JSONObject()
            try {
                val pm = packageManager
                val ai = pm.getApplicationInfo(pkg, 0)
                val basePath = ai.publicSourceDir ?: throw RuntimeException("APK 경로를 찾을 수 없습니다")
                val base = File(basePath)
                if (!base.exists() || !base.canRead()) throw RuntimeException("APK를 읽을 수 없습니다")
                val label = pm.getApplicationLabel(ai).toString().replace(Regex("[^\\p{L}\\p{N}._-]+"), "_")
                val ver = try { pm.getPackageInfo(pkg, 0).versionName ?: "" } catch (e: Exception) { "" }
                val splits = (ai.splitPublicSourceDirs ?: emptyArray<String>())
                    .filter { it != ai.publicSourceDir && File(it).canRead() }
                val dir = File(cacheDir, "apkexport").apply { mkdirs() }
                dir.listFiles()?.forEach { it.delete() }
                val name: String
                val outFile: File
                if (splits.isEmpty()) {
                    name = (if (ver.isNotBlank()) "$label-$ver.apk" else "$label.apk")
                    outFile = File(dir, name)
                    base.inputStream().use { input -> outFile.outputStream().use { input.copyTo(it) } }
                } else {
                    name = (if (ver.isNotBlank()) "$label-$ver.xapk" else "$label.xapk")
                    outFile = File(dir, name)
                    ZipOutputStream(BufferedOutputStream(FileOutputStream(outFile))).use { zos ->
                        fun add(f: File, entry: String) {
                            zos.putNextEntry(ZipEntry(entry))
                            f.inputStream().use { it.copyTo(zos) }
                            zos.closeEntry()
                        }
                        add(base, "base.apk")
                        splits.forEachIndexed { i, p -> add(File(p), "split_config_$i.apk") }
                    }
                }
                pendingApkFile = outFile
                val mime = if (name.endsWith(".apk", true)) "application/vnd.android.package-archive" else "application/octet-stream"
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mime
                    putExtra(Intent.EXTRA_TITLE, name)
                }
                runOnUiThread {
                    try { startActivityForResult(intent, APK_REQUEST) }
                    catch (e: Exception) { Toast.makeText(this@MainActivity, "저장 창을 열 수 없습니다", Toast.LENGTH_LONG).show() }
                }
                o.put("ok", true)
                o.put("name", name)
                o.put("bytes", outFile.length())
                o.put("splits", splits.size)
            } catch (e: Exception) {
                o.put("ok", false)
                o.put("error", e.message ?: "내보내지 못했습니다")
            }
            return o.toString()
        }

        /* ---------- v1.6.3: ⏰ 예약 태스크 (WorkManager) ---------- */

        /** 웹의 예약 목록을 받아 가장 이른 '지식 업데이트' 시각으로 예약합니다. */
        @JavascriptInterface
        fun scheduleTasks(json: String): String {
            return try {
                val o = JSONObject(json)
                val arr = o.optJSONArray("tasks") ?: JSONArray()
                var best: IntArray? = null
                for (i in 0 until arr.length()) {
                    val t = arr.getJSONObject(i)
                    val action = t.optString("action")
                    if (action != "library-sync" && action != "custom") continue
                    val hm = t.optString("time", "07:00").split(":")
                    val h = hm.getOrNull(0)?.toIntOrNull() ?: 7
                    val m = hm.getOrNull(1)?.toIntOrNull() ?: 0
                    if (best == null || h * 60 + m < best!![0] * 60 + best!![1]) best = intArrayOf(h, m)
                }
                getSharedPreferences(KnowledgeWorker.PREFS, MODE_PRIVATE).edit()
                    .putString("config", json).apply()
                if (best == null) {
                    KnowledgeWorker.cancel(this@MainActivity)
                    "꺼짐"
                } else {
                    KnowledgeWorker.schedule(this@MainActivity, best!![0], best!![1])
                    String.format(Locale.KOREA, "예약 %02d:%02d", best!![0], best!![1])
                }
            } catch (e: Exception) {
                "예약 실패: ${e.message}"
            }
        }

        @JavascriptInterface
        fun cancelTasks() {
            try { KnowledgeWorker.cancel(this@MainActivity) } catch (e: Exception) { }
        }

        @JavascriptInterface
        fun runTasksNow(): String {
            return try {
                KnowledgeWorker.runNow(this@MainActivity)
                "지금 백그라운드 실행을 걸었습니다"
            } catch (e: Exception) { "실행하지 못했습니다: ${e.message}" }
        }

        @JavascriptInterface
        fun getTaskState(): String {
            val o = JSONObject()
            try {
                val p = getSharedPreferences(KnowledgeWorker.PREFS, MODE_PRIVATE)
                o.put("scheduled", p.getBoolean("scheduled", false))
                o.put("hour", p.getInt("hour", 7))
                o.put("minute", p.getInt("minute", 0))
                o.put("lastRunAt", p.getLong("lastRunAt", 0L))
                o.put("lastFailAt", p.getLong("lastFailAt", 0L))
                val raw = p.getString("pending", "{}") ?: "{}"
                o.put("pending", JSONObject(raw).length())
                o.put("version", "1.6.3")
            } catch (e: Exception) { }
            return o.toString()
        }

        /** 백그라운드가 받아 둔 권을 넘기고 비웁니다(앱을 열 때 한 번). */
        @JavascriptInterface
        fun consumeTaskResults(): String {
            return try {
                val p = getSharedPreferences(KnowledgeWorker.PREFS, MODE_PRIVATE)
                val raw = p.getString("pending", "{}") ?: "{}"
                val obj = try { JSONObject(raw) } catch (e: Exception) { JSONObject() }
                val arr = JSONArray()
                val it = obj.keys()
                while (it.hasNext()) {
                    val k = it.next()
                    obj.optJSONObject(k)?.let { arr.put(it) }
                }
                p.edit().putString("pending", "{}").putInt("pendingCount", 0).apply()
                val out = JSONObject()
                out.put("at", p.getLong("lastRunAt", 0L))
                out.put("editions", arr)
                out.toString()
            } catch (e: Exception) { "" }
        }

        /* ---------- v1.4.0: 내 폰에 설치된 앱(플레이 스토어 포함) APK 읽기 ---------- */

        /** 설치된 앱 목록(이름·패키지·버전·APK 크기·분할 여부)을 JSON으로 돌려줍니다. */
        @JavascriptInterface
        fun listInstalledApps(): String {
            val out = JSONArray()
            try {
                val pm = packageManager
                val apps = pm.getInstalledApplications(0)
                for (ai in apps) {
                    try {
                        if (ai.packageName == packageName) continue
                        val isSystem = (ai.flags and (ApplicationInfo.FLAG_SYSTEM or ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0
                        val launch = pm.getLaunchIntentForPackage(ai.packageName) != null
                        if (isSystem && !launch) continue
                        val src = ai.publicSourceDir ?: continue
                        val f = File(src)
                        if (!f.exists() || !f.canRead() || f.length() <= 0L) continue
                        val pi = try { pm.getPackageInfo(ai.packageName, 0) } catch (e: Exception) { null }
                        val splits = ai.splitPublicSourceDirs ?: emptyArray<String>()
                        val o = JSONObject()
                        o.put("name", pm.getApplicationLabel(ai).toString())
                        o.put("pkg", ai.packageName)
                        o.put("ver", pi?.versionName ?: "")
                        o.put("size", f.length())
                        o.put("split", splits.size > 1)
                        o.put("launch", launch)
                        out.put(o)
                    } catch (e: Exception) { }
                }
            } catch (e: Exception) { }
            return out.toString()
        }

        /** 설치된 앱의 APK 위치·크기·분할 APK 목록. */
        @JavascriptInterface
        fun getInstalledApkInfo(pkg: String): String {
            val o = JSONObject()
            try {
                val pm = packageManager
                val ai = pm.getApplicationInfo(pkg, 0)
                val src = ai.publicSourceDir ?: ""
                o.put("pkg", pkg)
                o.put("path", src)
                o.put("size", if (src.isNotEmpty()) File(src).length() else 0L)
                o.put("name", pm.getApplicationLabel(ai).toString())
                val pi = try { pm.getPackageInfo(pkg, 0) } catch (e: Exception) { null }
                o.put("ver", pi?.versionName ?: "")
                val arr = JSONArray()
                (ai.splitPublicSourceDirs ?: emptyArray<String>()).forEach { if (it != src) arr.put(it) }
                o.put("splits", arr)
            } catch (e: Exception) {
                o.put("error", e.message ?: "not found")
                o.put("size", 0L)
            }
            return o.toString()
        }

        /** base.apk를 offset부터 length만큼 Base64로. 메모리 보호를 위해 2MB 단위로 나눠 읽습니다. */
        @JavascriptInterface
        fun readApkChunk(pkg: String, offset: Long, length: Int): String {
            return try {
                val ai = packageManager.getApplicationInfo(pkg, 0)
                val src = ai.publicSourceDir ?: ""
                if (src.isEmpty()) "" else RandomAccessFile(src, "r").use { raf ->
                    if (offset < 0L || offset >= raf.length()) "" else {
                        val len = minOf(length.toLong(), raf.length() - offset).toInt()
                        if (len <= 0) "" else {
                            raf.seek(offset)
                            val buf = ByteArray(len)
                            raf.readFully(buf)
                            Base64.encodeToString(buf, Base64.NO_WRAP)
                        }
                    }
                }
            } catch (e: Exception) { "" }
        }

        @JavascriptInterface
        fun getPendingShare(): String {
            val s = pendingShareJson ?: ""
            pendingShareJson = null
            return s
        }

        @JavascriptInterface
        fun speak(text: String) = runOnUiThread { speakNative(text) }

        @JavascriptInterface
        fun stopSpeaking() = runOnUiThread { tts?.stop() }

        @JavascriptInterface
        fun setSpeechRate(rate: Double) { speechRate = rate.toFloat().coerceIn(0.6f, 1.6f) }

        @JavascriptInterface
        fun startListening() = runOnUiThread { this@MainActivity.startListening() }

        @JavascriptInterface
        fun startVoice() = runOnUiThread { this@MainActivity.startListening() }

        /* v1.6.1 — 전화 수신 안내 */
        @JavascriptInterface
        fun setCallAnnounce(on: Boolean) = runOnUiThread {
            AppPrefs.setCallAnnounce(this@MainActivity, on)
            if (on) requestCallPermissions()
        }

        @JavascriptInterface
        fun getCallState(): String = callStateJson()

        @JavascriptInterface
        fun testCallAnnounce(name: String) = runOnUiThread {
            val who = if (name.isBlank()) "홍길동" else name
            speakNative(who + "님에게 전화가 왔습니다.")
        }

        /* v1.6.1 — ⌚ 워치 리모컨 */
        @JavascriptInterface
        fun setWatchRemote(on: Boolean) = runOnUiThread {
            AppPrefs.setWatchRemote(this@MainActivity, on)
            if (on) {
                WatchRemote.show(this@MainActivity)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !granted(Manifest.permission.POST_NOTIFICATIONS)) {
                    requestCallPermissions()
                }
            } else WatchRemote.hide(this@MainActivity)
        }

        @JavascriptInterface
        fun showWatchRemote() = runOnUiThread {
            AppPrefs.setWatchRemote(this@MainActivity, true)
            WatchRemote.show(this@MainActivity)
        }

        @JavascriptInterface
        fun replyWatch(text: String) = runOnUiThread {
            if (text.isBlank()) return@runOnUiThread
            WatchRemote.reply(this@MainActivity, "알파", text, pending = false)
        }

        @JavascriptInterface
        fun stopListening() {}

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread {
                try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) {}
            }
        }

        @JavascriptInterface
        fun setTheme(dark: Boolean) = runOnUiThread { applyBars(dark) }

        @JavascriptInterface
        fun getInfo(): String {
            val o = JSONObject()
            o.put("platform", "android")
            o.put("sdk", Build.VERSION.SDK_INT)
            o.put("model", Build.MODEL)
            o.put("version", "1.6.3")
            o.put("tts", ttsReady)
            return o.toString()
        }
    }

    private fun assetPathFor(path: String): String? {
        if (path == "/" || path == "/assets" || path == "/assets/") return "www/index.html"
        if (path == "/assets/www" || path == "/assets/www/") return "www/index.html"
        if (!path.startsWith("/assets/")) return null
        return path.removePrefix("/assets/")
    }

    private fun mimeFor(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
        "html", "htm" -> "text/html"
        "js", "mjs" -> "application/javascript"
        "css" -> "text/css"
        "json", "webmanifest" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "ico" -> "image/x-icon"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        "ttf" -> "font/ttf"
        "apk" -> "application/vnd.android.package-archive"
        else -> "application/octet-stream"
    }

    override fun onResume() { super.onResume(); webView.onResume() }
    override fun onPause() { super.onPause(); webView.onPause() }

    override fun onDestroy() {
        try { if (callReceiver != null) unregisterReceiver(callReceiver) } catch (e: Exception) {}
        callReceiver = null
        try { tts?.stop(); tts?.shutdown() } catch (e: Exception) {}
        tts = null
        if (::webView.isInitialized) { webView.loadUrl("about:blank"); webView.destroy() }
        super.onDestroy()
    }
}
