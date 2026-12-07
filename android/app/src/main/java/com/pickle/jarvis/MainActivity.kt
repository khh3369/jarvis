package com.pickle.jarvis

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * J.A.R.V.I.S. — WebView 껍데기.
 *
 * web/ 폴더의 PWA 를 assets/www 로 넣고 file:///android_asset/www/index.html 로 엽니다.
 * - 카메라/마이크 권한을 런타임에 요청하고 WebView 의 PermissionRequest 를 승인
 * - 사진 선택·촬영(onShowFileChooser)
 * - 네이티브 음성 인식(RecognizerIntent)·음성 출력(TextToSpeech) 브리지
 * - 로컬 http://192.168.x.x 서버를 부를 수 있도록 cleartext 허용
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var pendingPermissionRequest: PermissionRequest? = null

    private var tts: TextToSpeech? = null
    private var ttsReady = false

    private val photoLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult
        if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            val uri: Uri? = data?.data ?: cameraUri
            callback.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        } else {
            callback.onReceiveValue(null)
        }
        cameraUri = null
    }

    private val speechLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val text = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!text.isNullOrBlank()) sendSpeech(text, true, null)
            else sendSpeech("", true, "음성을 알아듣지 못했습니다. 다시 말해 주세요.")
        } else {
            sendSpeech("", true, null)
        }
    }

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
        val req = pendingPermissionRequest
        pendingPermissionRequest = null
        if (req != null) {
            val needed = req.resources.filter { res ->
                when (res) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> !granted(Manifest.permission.CAMERA)
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> !granted(Manifest.permission.RECORD_AUDIO)
                    else -> false
                }
            }
            if (needed.isEmpty()) req.grant(req.resources)
            else req.deny()
        }
        if (grants.values.any { !it }) {
            Toast.makeText(this, "권한이 꺼져 있습니다. 설정 > 앱 > JARVIS 에서 허용할 수 있습니다.", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
        window.statusBarColor = Color.parseColor("#04070B")
        window.navigationBarColor = Color.parseColor("#04070B")

        webView = WebView(this)
        webView.setBackgroundColor(Color.parseColor("#04070B"))
        setContentView(webView)

        configureWebView()
        setupTts()
        requestStartupPermissions()
        setupBackHandling()

        webView.loadUrl("file:///android_asset/www/index.html")
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.allowFileAccess = true
        s.allowContentAccess = true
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
        s.userAgentString = s.userAgentString + " JarvisApp/1.0.0"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        webView.addJavascriptInterface(Bridge(), "JarvisNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                // 앱 안의 파일과 앱 내부 링크는 WebView 안에서, 바깥 링크는 기본 브라우저로
                if (url.startsWith("file:///android_asset/www/")) return false
                if (url.startsWith("file:///android_asset/www")) return false
                if (url.startsWith("about:") || url.startsWith("javascript:")) return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    true
                } catch (e: Exception) {
                    false
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val missing = mutableListOf<String>()
                    for (res in request.resources) {
                        if (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE && !granted(Manifest.permission.CAMERA)) {
                            missing.add(Manifest.permission.CAMERA)
                        }
                        if (res == PermissionRequest.RESOURCE_AUDIO_CAPTURE && !granted(Manifest.permission.RECORD_AUDIO)) {
                            missing.add(Manifest.permission.RECORD_AUDIO)
                        }
                    }
                    if (missing.isEmpty()) {
                        request.grant(request.resources)
                    } else {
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
                    type = "image/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                val chooser = Intent.createChooser(content, "사진 선택")
                val camera = createCameraIntent()
                if (camera != null) {
                    chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camera))
                }
                return try {
                    photoLauncher.launch(chooser)
                    true
                } catch (e: ActivityNotFoundException) {
                    filePathCallback = null
                    Toast.makeText(this@MainActivity, "사진 선택 앱을 찾지 못했습니다.", Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }
    }

    private fun createCameraIntent(): Intent? {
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

    private fun setupTts() {
        tts = TextToSpeech(this) { status ->
            if (status == TextToSpeech.SUCCESS) {
                val res = tts?.setLanguage(Locale.KOREAN)
                ttsReady = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED
                if (!ttsReady) {
                    tts?.setLanguage(Locale.getDefault())
                    ttsReady = true
                }
                tts?.setSpeechRate(1.0f)
            }
        }
    }

    private fun requestStartupPermissions() {
        val needed = mutableListOf<String>()
        if (!granted(Manifest.permission.CAMERA)) needed.add(Manifest.permission.CAMERA)
        if (!granted(Manifest.permission.RECORD_AUDIO)) needed.add(Manifest.permission.RECORD_AUDIO)
        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        }
    }

    private fun setupBackHandling() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("(window.__jarvisBack && window.__jarvisBack()) ? 1 : 0") { result ->
                    if (result != "1") {
                        moveTaskToBack(true)
                    }
                }
            }
        })
    }

    private fun granted(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun sendSpeech(text: String, isFinal: Boolean, error: String?) {
        val obj = JSONObject()
        obj.put("text", text)
        obj.put("final", isFinal)
        if (error != null) obj.put("error", error)
        val js = "window.__jarvisOnSpeech && window.__jarvisOnSpeech(" + obj.toString() + ")"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private fun startListeningNative() {
        if (!granted(Manifest.permission.RECORD_AUDIO)) {
            sendSpeech("", true, "마이크 권한을 허용해 주세요.")
            permissionLauncher.launch(arrayOf(Manifest.permission.RECORD_AUDIO))
            return
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ko-KR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "자비스에게 말하세요")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        try {
            speechLauncher.launch(intent)
        } catch (e: ActivityNotFoundException) {
            sendSpeech("", true, "이 기기에서 음성 인식 앱을 찾지 못했습니다. 키보드로 입력해 주세요.")
        }
    }

    private fun speakNative(text: String) {
        if (text.isBlank()) return
        if (!ttsReady) {
            Toast.makeText(this, "음성 엔진을 준비하는 중입니다. 잠시 후 다시 시도해 주세요.", Toast.LENGTH_SHORT).show()
            return
        }
        tts?.stop()
        tts?.setSpeechRate(currentSpeechRate)
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "jarvis-utterance")
    }

    private var currentSpeechRate = 1.0f

    /** 웹(PWA)에서 부르는 네이티브 기능 */
    inner class Bridge {
        @JavascriptInterface
        fun speak(text: String) {
            runOnUiThread { speakNative(text) }
        }

        @JavascriptInterface
        fun stopSpeaking() {
            runOnUiThread { tts?.stop() }
        }

        @JavascriptInterface
        fun setSpeechRate(rate: Double) {
            // WebView 브리지는 double 을 넘깁니다(float 은 지원되지 않음)
            currentSpeechRate = rate.toFloat().coerceIn(0.6f, 1.6f)
        }

        @JavascriptInterface
        fun startListening() {
            runOnUiThread { startListeningNative() }
        }

        @JavascriptInterface
        fun stopListening() {
            // RecognizerIntent 는 별도 화면에서 동작하므로 별도 정지가 필요 없습니다.
        }

        @JavascriptInterface
        fun setKeepAwake(on: Boolean) {
            runOnUiThread {
                if (on) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (e: Exception) {
                    // 무시
                }
            }
        }

        @JavascriptInterface
        fun getInfo(): String {
            val obj = JSONObject()
            obj.put("platform", "android")
            obj.put("sdk", Build.VERSION.SDK_INT)
            obj.put("model", Build.MODEL)
            obj.put("version", BuildConfig.VERSION_NAME)
            obj.put("tts", ttsReady)
            return obj.toString()
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (e: Exception) {
            // 무시
        }
        tts = null
        webView.destroy()
        super.onDestroy()
    }
}
