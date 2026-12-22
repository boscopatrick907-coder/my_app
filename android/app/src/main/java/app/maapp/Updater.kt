package app.maapp

import android.app.Activity
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast

/**
 * Updates the app from the site: download the APK, then hand it to Android's installer, which
 * shows "Do you want to update this app?". Signed with the same key, so all settings are kept.
 */
object Updater {
    private val apkUrl get() = BuildConfig.BASE_URL + "/download/ma_app.apk"
    private var pending = -1L

    // Below Android 13 there is no export flag to pass; the 13+ branch passes RECEIVER_EXPORTED.
    @android.annotation.SuppressLint("UnspecifiedRegisterReceiverFlag")
    fun start(a: Activity) {
        // Android asks once whether ma_app may install updates.
        if (!a.packageManager.canRequestPackageInstalls()) {
            Toast.makeText(a, "Allow ma_app to install updates, then tap Update again.", Toast.LENGTH_LONG).show()
            a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName)))
            return
        }
        try {
            val dm = a.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val request = DownloadManager.Request(Uri.parse(apkUrl))
                .setTitle("ma_app update")
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationInExternalFilesDir(a, null, "ma_app-update-${System.currentTimeMillis()}.apk")
            pending = dm.enqueue(request)
            val app = a.applicationContext
            val receiver = object : BroadcastReceiver() {
                override fun onReceive(c: Context, i: Intent) {
                    val id = i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1)
                    if (id != pending) return
                    app.unregisterReceiver(this)
                    install(app, dm, id)
                }
            }
            val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
            if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
            else app.registerReceiver(receiver, filter)
            Toast.makeText(a, "Downloading the update…", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            openInBrowser(a)
        }
    }

    private fun install(c: Context, dm: DownloadManager, id: Long) {
        val uri = dm.getUriForDownloadedFile(id)
        if (uri == null) {
            Toast.makeText(c, "The update didn't download. Check your connection and try again.", Toast.LENGTH_LONG).show()
            return
        }
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            c.startActivity(intent)
        } catch (e: Exception) {
            openInBrowser(c)
        }
    }

    /** Fallback: let the browser download it, then tap the download to update. */
    private fun openInBrowser(c: Context) {
        c.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
