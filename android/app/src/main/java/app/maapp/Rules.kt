package app.maapp

import java.util.Calendar

/**
 * Per-app rules on top of focus time.
 * limitMin: minutes a day the app may be used freely (0 = no limit).
 * messaging: once the free minutes are used, the app stays closed except for calls, the chosen
 * timetable blocks ("Replies", "Business") and a few quick 5-minute opens a day.
 */
data class AppRule(val limitMin: Int = 0, val messaging: Boolean = false)

enum class Reason { FOCUS, LIMIT, MESSAGING }

sealed class Verdict {
    /** Allowed. `counts` is true when this time comes out of the app's daily minutes. */
    data class Allow(val counts: Boolean = false, val call: Boolean = false) : Verdict()
    data class Block(val reason: Reason, val title: String, val untilMillis: Long) : Verdict()
}

object Rules {
    const val QUICK_OPENS = 3

    /** WhatsApp and similar apps show calls in their own screen; its class name says so. */
    fun isCallScreen(className: String?): Boolean {
        val c = className?.lowercase() ?: return false
        return "voip" in c || "callscreen" in c || "incomingcall" in c || "callactivity" in c || "calling." in c
    }

    /**
     * The one decision, unit-tested. Order: a pass, then calls, then focus time, then free daily
     * minutes, then the messaging rule, then the daily limit.
     */
    fun decide(
        className: String?,
        hasPass: Boolean,
        focus: Active?,
        blockedInFocus: Boolean,
        rule: AppRule?,
        usedMs: Long,
        openNow: Boolean,
        nextOpen: Long?,
        now: Long,
    ): Verdict {
        if (hasPass) return Verdict.Allow()
        if (rule?.messaging == true && isCallScreen(className)) return Verdict.Allow(call = true)
        if (focus != null && blockedInFocus) return Verdict.Block(Reason.FOCUS, focus.title, focus.untilMillis)
        if (rule == null) return Verdict.Allow()
        val left = rule.limitMin * 60_000L - usedMs
        if (rule.messaging) {
            if (openNow) return Verdict.Allow()
            if (left > 0) return Verdict.Allow(counts = true)
            return if (nextOpen != null) Verdict.Block(Reason.MESSAGING, "Opens at ${Focus.clock(nextOpen)}", nextOpen)
            else Verdict.Block(Reason.MESSAGING, "Closed for today", midnightAfter(now))
        }
        if (rule.limitMin <= 0) return Verdict.Allow()
        if (left > 0) return Verdict.Allow(counts = true)
        return Verdict.Block(Reason.LIMIT, "Daily limit reached", midnightAfter(now))
    }

    /** True if `now` falls in one of the blocks. */
    fun inAny(blocks: List<Block>, now: Long): Boolean = Focus.activeAt(blocks, 0, now) != null

    /** Start of the next block today, or null if none is left today. */
    fun nextStartToday(blocks: List<Block>, now: Long): Long? {
        val cal = Calendar.getInstance().apply { timeInMillis = now }
        val dayIndex = (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7
        val minute = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val start = blocks.filter { (it.days shr dayIndex) and 1 == 1 && it.startMin > minute }.minOfOrNull { it.startMin } ?: return null
        return (cal.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, start / 60); set(Calendar.MINUTE, start % 60); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
    }

    fun midnightAfter(now: Long): Long = Calendar.getInstance().apply {
        timeInMillis = now
        add(Calendar.DAY_OF_YEAR, 1)
        set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    fun minutesLabel(m: Int): String = when {
        m <= 0 -> "free minutes"
        m % 60 == 0 -> if (m == 60) "1 hour" else "${m / 60} hours"
        m > 60 -> "${m / 60} h ${m % 60} min"
        else -> "$m minutes"
    }

    fun dayKey(now: Long): String {
        val c = Calendar.getInstance().apply { timeInMillis = now }
        return String.format(java.util.Locale.ROOT, "%04d%02d%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
    }
}
