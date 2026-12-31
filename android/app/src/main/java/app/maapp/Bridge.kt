package app.maapp

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/**
 * What the ma_app pages can ask the phone, as window.MaAndroid. Every call checks that the page
 * showing is ma_app itself, so no other site can read your apps or change the blocker.
 */
class Bridge(private val activity: MainActivity) {
    private val ctx get() = activity.applicationContext

    private fun trusted(): Boolean = activity.onOwnSite

    @JavascriptInterface
    fun version(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun versionCode(): Int = BuildConfig.VERSION_CODE

    /** Downloads the latest APK from the site and opens Android's "Update" prompt. */
    @JavascriptInterface
    fun updateApp() {
        if (!trusted()) return
        activity.runOnUiThread { Updater.start(activity) }
    }

    @JavascriptInterface
    fun status(): String {
        if (!trusted()) return "{}"
        val active = Focus.active(ctx)
        return JSONObject()
            .put("enabled", Perms.ready(ctx))
            .put("usageAccess", Perms.usageAccess(ctx))
            .put("overlay", Perms.overlay(ctx))
            .put("blockedCount", Focus.blocked(ctx).size)
            .put("blocks", JSONArray(Focus.blocksJson(ctx)))
            .put("lastSync", Focus.lastSync(ctx))
            .put("activeTitle", active?.title ?: JSONObject.NULL)
            .put("activeUntil", active?.untilMillis ?: JSONObject.NULL)
            .toString()
    }

    /** Daily limits and messaging rules, with today's use, for the Focus page. */
    @JavascriptInterface
    fun rules(): String {
        if (!trusted()) return "{}"
        Focus.ensureDefaults(ctx)
        val apps = JSONObject()
        for ((pkg, r) in Focus.rules(ctx)) {
            apps.put(
                pkg,
                JSONObject().put("limitMin", r.limitMin).put("messaging", r.messaging)
                    .put("label", BlockActivity.labelOf(ctx, pkg))
                    .put("usedMin", Focus.usedMs(ctx, pkg) / 60_000)
                    .put("quickLeft", Focus.quickLeft(ctx, pkg)),
            )
        }
        val titles = JSONArray()
        Focus.routine(ctx).map { it.title }.distinct().forEach { titles.put(it) }
        return JSONObject()
            .put("apps", apps)
            .put("openTitles", JSONArray(Focus.openTitles(ctx).toList()))
            .put("routineTitles", titles)
            .put("screens", JSONArray(Focus.screens(ctx)))
            .toString()
    }

    @JavascriptInterface
    fun setRule(pkg: String, limitMin: Int, messaging: Boolean) {
        if (!trusted() || pkg.isBlank()) return
        Focus.setRule(ctx, pkg, AppRule(limitMin.coerceIn(0, 24 * 60), messaging))
        GuardService.ensure(ctx)
    }

    @JavascriptInterface
    fun setOpenTitles(json: String) {
        if (!trusted()) return
        val a = JSONArray(json)
        Focus.setOpenTitles(ctx, List(a.length()) { a.getString(it) }.toSet())
    }

    /** Launchable apps with a small icon, sorted by name. */
    @JavascriptInterface
    fun apps(): String {
        if (!trusted()) return "[]"
        val pm = ctx.packageManager
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        @Suppress("DEPRECATION")
        val list = pm.queryIntentActivities(launcher, 0)
            .map { it.activityInfo.applicationInfo }
            .distinctBy { it.packageName }
            .filter { it.packageName != ctx.packageName }
            .map { info -> Triple(info.packageName, pm.getApplicationLabel(info).toString(), info) }
            .sortedBy { it.second.lowercase() }
        val blocked = Focus.blocked(ctx)
        val out = JSONArray()
        for ((pkg, label, info) in list) {
            out.put(
                JSONObject().put("pkg", pkg).put("label", label).put("blocked", pkg in blocked)
                    .put("icon", iconData(pm.getApplicationIcon(info))),
            )
        }
        return out.toString()
    }

    @JavascriptInterface
    fun setBlocked(json: String) {
        if (!trusted()) return
        val a = JSONArray(json)
        Focus.setBlocked(ctx, List(a.length()) { a.getString(it) }.toSet())
    }

    @JavascriptInterface
    fun startFocus(minutes: Int) {
        if (!trusted()) return
        Focus.startManual(ctx, minutes)
    }

    /** Copies the focus blocks again; the page gets window.maFocusSynced(ok) when done. */
    @JavascriptInterface
    fun sync() {
        if (!trusted()) return
        Focus.sync(ctx) { ok -> activity.runOnUiThread { activity.js("window.maFocusSynced && window.maFocusSynced($ok)") } }
    }

    /** Usage access: lets the guard see which app is in front. */
    @JavascriptInterface
    fun openUsageAccess() {
        if (!trusted()) return
        val pkg = Uri.parse("package:" + ctx.packageName)
        val direct = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { activity.startActivity(direct) }.onFailure {
            activity.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    /** Display over other apps: lets the block screen open on top of a blocked app. */
    @JavascriptInterface
    fun openOverlaySettings() {
        if (!trusted()) return
        activity.startActivity(
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
    }

    /** App info: battery settings, notifications. */
    @JavascriptInterface
    fun openAppInfo() {
        if (!trusted()) return
        activity.startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
    }

    private fun iconData(d: android.graphics.drawable.Drawable): String {
        val size = 72
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        d.setBounds(0, 0, size, size)
        d.draw(c)
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
        bmp.recycle()
        return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
}
