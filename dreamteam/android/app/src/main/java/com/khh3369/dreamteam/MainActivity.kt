package com.khh3369.dreamteam

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast

/**
 * 1인 AI 드림팀 — WebView 껍데기.
 *
 * file:// 대신 https://appassets.androidplatform.net/assets/www/index.html 로 엽니다.
 * - file:// 페이지는 Origin: null 로 요청해 OpenRouter·Anthropic 같은 API의 CORS/preflight가 막힙니다.
 *   appassets(https) 출처로 열면 정상 Origin이 붙어 fetch가 됩니다.
 * - shouldInterceptRequest가 /assets/... 요청을 앱 assets에서 읽어 돌려줍니다(외부 라이브러리 없음).
 * - domStorageEnabled: API 키·작업 기록(localStorage)을 기기에 유지합니다.
 * - 외부 링크(웹 챗·키 발급 페이지)는 기본 브라우저로 넘깁니다.
 * - AndroidBridge.saveText(): 최종 완성본을 .md/.txt로 저장(사용자가 저장 위치를 고름).
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private val assetHost = "appassets.androidplatform.net"

    private var pendingSaveContent: String? = null
    private var pendingSaveName: String? = null
    private val saveFileRequest = 4301

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.statusBarColor = Color.parseColor("#0F5132")
            window.navigationBarColor = Color.parseColor("#F4F6F1")
        }

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        webView = WebView(this)
        webView.setBackgroundColor(Color.parseColor("#F4F6F1"))
        setContentView(webView)

        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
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
        s.userAgentString = s.userAgentString + " DreamTeamApp/1.0.0"

        webView.addJavascriptInterface(Bridge(), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (url.host != assetHost) return null
                val assetPath = assetPathFor(url.path) ?: return null
                return try {
                    val stream = assets.open(assetPath, android.content.res.AssetManager.ACCESS_STREAMING)
                    val mime = mimeFor(assetPath)
                    val encoding = if (mime.startsWith("text/") || mime == "application/javascript" ||
                        mime == "application/json" || mime == "image/svg+xml") "UTF-8" else null
                    val res = WebResourceResponse(mime, encoding, stream)
                    res.responseHeaders = mapOf(
                        "Access-Control-Allow-Origin" to "*",
                        "Cache-Control" to "no-cache"
                    )
                    res
                } catch (e: Exception) {
                    null
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                val scheme = url.scheme ?: ""
                if (url.host == assetHost) return false
                if (scheme == "file" || scheme == "about" || scheme == "javascript" || scheme == "data") return false
                // 웹 챗·키 발급 페이지 등 외부 https 링크는 기본 브라우저로
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (e: Exception) {
                    false
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            // window.open은 현재 WebView에서 열리지 않고 외부 브라우저로 넘깁니다.
            override fun onCreateWindow(
                view: WebView?, isDialog: Boolean, isUserGesture: Boolean, resultMsg: android.os.Message?
            ): Boolean = false
        }

        webView.loadUrl("https://$assetHost/assets/www/index.html")
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == saveFileRequest) {
            val content = pendingSaveContent ?: ""
            val name = pendingSaveName ?: "dreamteam.md"
            pendingSaveContent = null
            pendingSaveName = null
            if (resultCode != RESULT_OK || data?.data == null) {
                Toast.makeText(this, "저장을 취소했습니다", Toast.LENGTH_SHORT).show()
                return
            }
            try {
                contentResolver.openOutputStream(data.data!!)?.use { out ->
                    out.write(content.toByteArray(Charsets.UTF_8))
                    out.flush()
                }
                Toast.makeText(this, "💾 $name 저장 완료", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(this, "저장하지 못했습니다: ${e.message}", Toast.LENGTH_LONG).show()
            }
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    inner class Bridge {
        /** 완성본을 .md/.txt로 저장합니다. 저장 위치는 사용자가 고릅니다. */
        @JavascriptInterface
        fun saveText(name: String, content: String): Boolean {
            return try {
                val safe = if (name.lowercase().endsWith(".md") || name.lowercase().endsWith(".txt")) name else "$name.md"
                pendingSaveContent = content
                pendingSaveName = safe
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (safe.endsWith(".txt")) "text/plain" else "text/markdown"
                    putExtra(Intent.EXTRA_TITLE, safe)
                }
                runOnUiThread { startActivityForResult(intent, saveFileRequest) }
                true
            } catch (e: Exception) {
                pendingSaveContent = null
                pendingSaveName = null
                false
            }
        }

        @JavascriptInterface
        fun appVersion(): String = "1.0.0"

        @JavascriptInterface
        fun isApp(): Boolean = true
    }

    private fun assetPathFor(path: String?): String? {
        val p = path ?: return null
        if (p == "/" || p == "/assets" || p == "/assets/") return "www/index.html"
        if (p == "/assets/www" || p == "/assets/www/") return "www/index.html"
        if (!p.startsWith("/assets/")) return null
        return p.removePrefix("/assets/")
    }

    private fun mimeFor(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase()) {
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
            else -> "application/octet-stream"
        }
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onPause() {
        super.onPause()
        if (::webView.isInitialized) webView.onPause()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.loadUrl("about:blank")
            webView.destroy()
        }
        super.onDestroy()
    }
}
