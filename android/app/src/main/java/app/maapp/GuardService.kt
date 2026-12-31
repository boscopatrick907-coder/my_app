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
import android.os.PowerManager

/**
 * The focus guard. Runs with a notification while the blocker is set up. During focus time it
 * checks every second which app is in front (Usage access) and covers a blocked app with the
 * block screen. Outside focus time it only wakes every 20 seconds. It reads nothing else.
 */
class GuardService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var foreground: String? = null
    private var foregroundClass: String? = null
    private var lastQuery = 0L
    private var lastTick = 0L
    private var lastShown = ""

    private val tick = object : Runnable {
        override fun run() {
            val c = this@GuardService
            val active = Focus.active(c)
            val rules = Focus.rules(c)
            val screenOn = getSystemService(PowerManager::class.java).isInteractive
            if (screenOn && (active != null || rules.isNotEmpty())) check(active, rules)
            lastTick = System.currentTimeMillis()
            notifyState(active)
            Focus.syncIfStale(c)
            handler.postDelayed(this, if (screenOn && (active != null || rules.isNotEmpty())) 1_000 else 20_000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        Focus.ensureDefaults(this)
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

    private fun check(active: Active?, rules: Map<String, AppRule>) {
        val now = System.currentTimeMillis()
        val pkg = frontApp() ?: return
        if (pkg == packageName) return
        val rule = rules[pkg]
        if (rule?.messaging == true) foregroundClass?.let { Focus.noteScreen(this, it) }
        val open = rule?.messaging == true && Rules.inAny(Focus.openBlocks(this), now)
        val verdict = Rules.decide(
            className = foregroundClass,
            hasPass = Focus.hasPass(this, pkg),
            focus = active,
            blockedInFocus = pkg in Focus.blocked(this),
            rule = rule,
            usedMs = Focus.usedMs(this, pkg, now),
            openNow = open,
            nextOpen = if (rule?.messaging == true) Rules.nextStartToday(Focus.openBlocks(this), now) else null,
            now = now,
        )
        when (verdict) {
            is Verdict.Allow -> {
                // A call: WhatsApp stays open for 5 minutes after it, so you can reply.
                if (verdict.call) Focus.grantPass(this, pkg)
                if (verdict.counts && lastTick > 0) Focus.addUsed(this, pkg, (now - lastTick).coerceIn(0, 5_000), now)
            }
            is Verdict.Block -> {
                startActivity(
                    Intent(this, BlockActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                        .putExtra(BlockActivity.EXTRA_PKG, pkg)
                        .putExtra(BlockActivity.EXTRA_TITLE, verdict.title)
                        .putExtra(BlockActivity.EXTRA_UNTIL, verdict.untilMillis)
                        .putExtra(BlockActivity.EXTRA_REASON, verdict.reason.name)
                        .putExtra(BlockActivity.EXTRA_LIMIT, rule?.limitMin ?: 0),
                )
                foreground = packageName
                foregroundClass = null
            }
        }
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
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
                foreground = e.packageName
                foregroundClass = e.className
            }
        }
        return foreground
    }

    private fun notifyState(active: Active?) {
        val count = Focus.blocked(this).size
        val (title, text) = if (active != null) {
            "${active.title} until ${Focus.clock(active.untilMillis)}" to
                if (count == 0) "No apps chosen to block yet." else "$count ${if (count == 1) "app" else "apps"} blocked."
        } else {
            val limits = Focus.rules(this).size
            "Focus guard is on" to if (limits == 0) "Waiting for your next focus block." else "Daily limits on for $limits ${if (limits == 1) "app" else "apps"}."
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
