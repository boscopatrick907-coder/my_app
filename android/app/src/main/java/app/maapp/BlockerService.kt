package app.maapp

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

/**
 * Watches which app comes to the front. During a focus block, a blocked app is sent home and
 * the ma_app block screen opens instead. Nothing on screen is read and nothing is sent anywhere.
 */
class BlockerService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return
        Focus.syncIfStale(this)
        if (pkg !in Focus.blocked(this)) return
        if (Focus.hasPass(this, pkg)) return
        val active = Focus.active(this) ?: return

        performGlobalAction(GLOBAL_ACTION_HOME)
        startActivity(
            Intent(this, BlockActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(BlockActivity.EXTRA_PKG, pkg)
                .putExtra(BlockActivity.EXTRA_TITLE, active.title)
                .putExtra(BlockActivity.EXTRA_UNTIL, active.untilMillis),
        )
    }

    override fun onInterrupt() {}

    companion object {
        /** True when the person has switched the blocker on in Accessibility settings. */
        fun isEnabled(c: Context): Boolean {
            val enabled = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
            val me = ComponentName(c, BlockerService::class.java)
            return enabled.split(':').any { ComponentName.unflattenFromString(it) == me }
        }
    }
}
