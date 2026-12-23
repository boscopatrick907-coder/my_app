package app.maapp

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedDispatcher

/** ma_app itself: the live site in a full-screen WebView, plus the bridge to the blocker. */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private val home: Uri = Uri.parse(BuildConfig.BASE_URL)

    /** Set as each page starts loading; the bridge answers only while this is true. */
    @Volatile var onOwnSite = false
        private set

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(0xFF10164A.toInt())
        web.overScrollMode = View.OVER_SCROLL_NEVER
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            setSupportZoom(false)
            userAgentString = "$userAgentString ma_app-android/${BuildConfig.VERSION_NAME}"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        web.addJavascriptInterface(Bridge(this), "MaAndroid")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (isOwn(request.url)) return false
                // Anything else (a paper, a GitHub link) opens in the phone's browser.
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                return true
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                onOwnSite = url != null && isOwn(Uri.parse(url))
            }
            override fun onPageFinished(view: WebView, url: String?) {
                onOwnSite = url != null && isOwn(Uri.parse(url))
                CookieManager.getInstance().flush()
            }
        }
        // Files (like an APK) go to the phone's browser, which knows how to download them.
        web.setDownloadListener { url, _, _, _, _ ->
            runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
        }
        setContentView(web)

        if (android.os.Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { back() }
        }
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(startUrl(intent))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra(EXTRA_PATH)?.let { web.loadUrl(startUrl(intent)) }
    }

    override fun onResume() {
        super.onResume()
        Focus.sync(this)
        GuardService.ensure(this)
        askForNotificationsOnce()
        js("window.maFocusRefresh && window.maFocusRefresh()")
    }

    override fun onPause() {
        CookieManager.getInstance().flush()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Handled for Android 12 and below.")
    override fun onBackPressed() = back()

    private fun back() {
        if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
    }

    /** The guard shows "Study until 06:30" in a notification; Android 13+ asks once to allow it. */
    private fun askForNotificationsOnce() {
        if (android.os.Build.VERSION.SDK_INT < 33 || !Perms.ready(this)) return
        val prefs = getSharedPreferences("app", MODE_PRIVATE)
        if (prefs.getBoolean("askedNotifications", false)) return
        prefs.edit().putBoolean("askedNotifications", true).apply()
        if (checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1)
        }
    }

    fun js(code: String) = web.evaluateJavascript(code, null)

    private fun isOwn(u: Uri) = u.scheme == "https" && u.host == home.host

    private fun startUrl(i: Intent?): String = BuildConfig.BASE_URL + (i?.getStringExtra(EXTRA_PATH) ?: "/today")

    companion object {
        const val EXTRA_PATH = "path"
    }
}
