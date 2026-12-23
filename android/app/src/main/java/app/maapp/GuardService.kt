package app.maapp

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * The focus guard. Runs with a notification while the blocker is set up. During focus time it
 * checks every second which app is in front (Usage access) and covers a blocked app with the
 * block screen. Outside focus time it only wakes every 20 seconds. It reads nothing else.
 */
class GuardService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var foreground: String? = null
    private var lastQuery = 0L
    private var lastShown = ""

    private val tick = object : Runnable {
        override fun run() {
            val active = Focus.active(this@GuardService)
            if (active != null) check(active)
            notifyState(active)
            Focus.syncIfStale(this@GuardService)
            handler.postDelayed(this, if (active != null) 1_000 else 20_000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.channel_name), NotificationManager.IMPORTANCE_LOW))
        val n = notification("Focus guard is on", "Waiting for your next focus block.")
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(ID, n)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Perms.ready(this)) {
            stopSelf()
            return START_NOT_STICKY
        }
        handler.removeCallbacks(tick)
        handler.post(tick)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(tick)
        super.onDestroy()
    }

    private fun check(active: Active) {
        val pkg = frontApp() ?: return
        if (pkg == packageName || pkg !in Focus.blocked(this) || Focus.hasPass(this, pkg)) return
        startActivity(
            Intent(this, BlockActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                .putExtra(BlockActivity.EXTRA_PKG, pkg)
                .putExtra(BlockActivity.EXTRA_TITLE, active.title)
                .putExtra(BlockActivity.EXTRA_UNTIL, active.untilMillis),
        )
        foreground = packageName
    }

    /** The app most recently brought to the front, from the usage events since the last check. */
    private fun frontApp(): String? {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val from = if (lastQuery == 0L) now - 60_000 else lastQuery - 2_000
        lastQuery = now
        val events = usm.queryEvents(from, now)
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) foreground = e.packageName
        }
        return foreground
    }

    private fun notifyState(active: Active?) {
        val count = Focus.blocked(this).size
        val (title, text) = if (active != null) {
            "${active.title} until ${Focus.clock(active.untilMillis)}" to
                if (count == 0) "No apps chosen to block yet." else "$count ${if (count == 1) "app" else "apps"} blocked."
        } else {
            "Focus guard is on" to "Waiting for your next focus block."
        }
        val key = "$title|$text"
        if (key == lastShown) return
        lastShown = key
        getSystemService(NotificationManager::class.java).notify(ID, notification(title, text))
    }

    private fun notification(title: String, text: String): Notification {
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).putExtra(MainActivity.EXTRA_PATH, "/focus"),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(open)
            .setOngoing(true)
            .setShowWhen(false)
            .build()
    }

    companion object {
        private const val CHANNEL = "focus"
        private const val ID = 7

        /** Starts the guard if both permissions are on. Safe to call often. */
        fun ensure(c: Context) {
            if (!Perms.ready(c)) return
            runCatching { c.startForegroundService(Intent(c, GuardService::class.java)) }
        }
    }
}
