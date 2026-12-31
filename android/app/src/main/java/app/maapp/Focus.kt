package app.maapp

import android.content.Context
import android.content.SharedPreferences
import android.webkit.CookieManager
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import kotlin.concurrent.thread

/** A focus block from the timetable. Days: bit 0 = Monday … bit 6 = Sunday. Minutes after midnight. */
data class Block(val title: String, val days: Int, val startMin: Int, val endMin: Int)

/** What is in force right now: a timetable block or a "Focus now" session, and when it ends. */
data class Active(val title: String, val untilMillis: Long)

/** Everything the blocker remembers, kept in one small preferences file on the phone. */
object Focus {
    private const val PREFS = "focus"
    private const val SYNC_EVERY_MS = 3 * 60 * 60 * 1000L
    const val PASS_MS = 5 * 60 * 1000L

    private fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ---- the apps to block ----
    fun blocked(c: Context): Set<String> = prefs(c).getStringSet("blocked", emptySet()) ?: emptySet()
    fun setBlocked(c: Context, pkgs: Set<String>) = prefs(c).edit().putStringSet("blocked", HashSet(pkgs)).apply()

    // ---- the focus blocks, copied from the timetable ----
    fun blocks(c: Context): List<Block> = parseBlocks(prefs(c).getString("blocks", "[]") ?: "[]")

    /** The whole timetable, for the blocks where a messaging app opens by itself. */
    fun routine(c: Context): List<Block> = parseBlocks(prefs(c).getString("routine", "[]") ?: "[]")

    private fun parseBlocks(raw: String): List<Block> {
        return try {
            val a = JSONArray(raw)
            List(a.length()) { i ->
                val o = a.getJSONObject(i)
                Block(o.optString("title", "Focus"), o.getInt("days"), o.getInt("startMin"), o.getInt("endMin"))
            }
        } catch (e: Exception) {
            emptyList()
        }
    }
    fun blocksJson(c: Context): String = prefs(c).getString("blocks", "[]") ?: "[]"
    fun lastSync(c: Context): Long = prefs(c).getLong("lastSync", 0)

    /** Copies the focus blocks from the server, using the session cookie of the signed-in WebView. */
    fun sync(c: Context, done: ((Boolean) -> Unit)? = null) {
        val app = c.applicationContext
        thread(name = "focus-sync") {
            var ok = false
            try {
                val url = BuildConfig.BASE_URL + "/api/focus"
                val cookie = CookieManager.getInstance().getCookie(BuildConfig.BASE_URL)
                val conn = URL(url).openConnection() as HttpURLConnection
                conn.connectTimeout = 10_000
                conn.readTimeout = 10_000
                if (cookie != null) conn.setRequestProperty("Cookie", cookie)
                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val blocks = json.getJSONArray("blocks")
                    val routine = json.optJSONArray("routine") ?: JSONArray()
                    prefs(app).edit()
                        .putString("blocks", blocks.toString())
                        .putString("routine", routine.toString())
                        .putLong("lastSync", System.currentTimeMillis())
                        .apply()
                    ok = true
                }
                conn.disconnect()
            } catch (e: Exception) {
                // No connection: keep the last copy; the blocker still works offline.
            }
            done?.invoke(ok)
        }
    }

    fun syncIfStale(c: Context) {
        if (System.currentTimeMillis() - lastSync(c) > SYNC_EVERY_MS) sync(c)
    }

    // ---- "Focus now": a session started by hand ----
    fun manualUntil(c: Context): Long = prefs(c).getLong("manualUntil", 0)
    fun startManual(c: Context, minutes: Int) {
        val until = System.currentTimeMillis() + minutes.coerceIn(5, 240) * 60_000L
        prefs(c).edit().putLong("manualUntil", maxOf(until, manualUntil(c))).apply()
    }

    // ---- 5-minute passes after the 30-second wait ----
    fun grantPass(c: Context, pkg: String) =
        prefs(c).edit().putLong("pass:$pkg", System.currentTimeMillis() + PASS_MS).apply()
    fun hasPass(c: Context, pkg: String): Boolean = prefs(c).getLong("pass:$pkg", 0) > System.currentTimeMillis()

    // ---- per-app rules: daily minutes, messaging apps ----
    private val DEFAULTS = mapOf(
        "com.android.chrome" to AppRule(limitMin = 60),
        "com.whatsapp" to AppRule(limitMin = 30, messaging = true),
        "com.whatsapp.w4b" to AppRule(limitMin = 30, messaging = true),
    )

    /** Set once, on the first run of a version with rules: Chrome 1 hour, WhatsApp 30 minutes. */
    fun ensureDefaults(c: Context) {
        val p = prefs(c)
        if (p.contains("rules")) return
        val pm = c.packageManager
        val installed = DEFAULTS.filterKeys { pm.getLaunchIntentForPackage(it) != null }
        p.edit()
            .putString("rules", rulesToJson(installed).toString())
            .putStringSet("openTitles", setOf("Replies", "Business"))
            .apply()
    }

    fun rules(c: Context): Map<String, AppRule> = try {
        val o = JSONObject(prefs(c).getString("rules", "{}") ?: "{}")
        o.keys().asSequence().associateWith { k ->
            val r = o.getJSONObject(k)
            AppRule(r.optInt("limitMin", 0), r.optBoolean("messaging", false))
        }
    } catch (e: Exception) {
        emptyMap()
    }

    fun setRule(c: Context, pkg: String, rule: AppRule?) {
        val all = rules(c).toMutableMap()
        if (rule == null || (rule.limitMin <= 0 && !rule.messaging)) all.remove(pkg) else all[pkg] = rule
        prefs(c).edit().putString("rules", rulesToJson(all).toString()).apply()
    }

    private fun rulesToJson(m: Map<String, AppRule>) = JSONObject().apply {
        for ((k, r) in m) put(k, JSONObject().put("limitMin", r.limitMin).put("messaging", r.messaging))
    }

    /** Titles of the timetable blocks during which messaging apps open by themselves. */
    fun openTitles(c: Context): Set<String> = prefs(c).getStringSet("openTitles", emptySet()) ?: emptySet()
    fun setOpenTitles(c: Context, titles: Set<String>) = prefs(c).edit().putStringSet("openTitles", HashSet(titles)).apply()
    fun openBlocks(c: Context): List<Block> {
        val titles = openTitles(c)
        return routine(c).filter { it.title in titles }
    }

    // ---- minutes used today, per app ----
    fun usedMs(c: Context, pkg: String, now: Long = System.currentTimeMillis()): Long =
        prefs(c).getLong("used:${Rules.dayKey(now)}:$pkg", 0)

    fun addUsed(c: Context, pkg: String, ms: Long, now: Long = System.currentTimeMillis()) {
        val key = "used:${Rules.dayKey(now)}:$pkg"
        val p = prefs(c)
        val e = p.edit().putLong(key, p.getLong(key, 0) + ms)
        // Forget earlier days.
        for (k in p.all.keys) if (k.startsWith("used:") && !k.startsWith("used:${Rules.dayKey(now)}:")) e.remove(k)
        e.apply()
    }

    // ---- quick 5-minute opens for messaging apps ----
    fun quickLeft(c: Context, pkg: String, now: Long = System.currentTimeMillis()): Int =
        Rules.QUICK_OPENS - prefs(c).getInt("quick:${Rules.dayKey(now)}:$pkg", 0)

    fun useQuick(c: Context, pkg: String, now: Long = System.currentTimeMillis()): Boolean {
        if (quickLeft(c, pkg, now) <= 0) return false
        val key = "quick:${Rules.dayKey(now)}:$pkg"
        val p = prefs(c)
        val e = p.edit().putInt(key, p.getInt(key, 0) + 1)
        for (k in p.all.keys) if (k.startsWith("quick:") && !k.startsWith("quick:${Rules.dayKey(now)}:")) e.remove(k)
        e.apply()
        grantPass(c, pkg)
        return true
    }

    // ---- screens seen in messaging apps, to check that calls are recognised ----
    fun noteScreen(c: Context, cls: String) {
        val p = prefs(c)
        val list = (p.getString("screens", "") ?: "").split("\n").filter { it.isNotBlank() }.toMutableList()
        list.remove(cls)
        list.add(0, cls)
        p.edit().putString("screens", list.take(12).joinToString("\n")).apply()
    }
    fun screens(c: Context): List<String> = (prefs(c).getString("screens", "") ?: "").split("\n").filter { it.isNotBlank() }

    /** The focus in force right now, or null. */
    fun active(c: Context, now: Long = System.currentTimeMillis()): Active? = activeAt(blocks(c), manualUntil(c), now)

    /** Pure rule, unit-tested: a "Focus now" session wins, else the timetable block covering this minute. */
    fun activeAt(blocks: List<Block>, manualUntil: Long, now: Long): Active? {
        if (manualUntil > now) return Active("Focus session", manualUntil)
        val cal = Calendar.getInstance().apply { timeInMillis = now }
        val dayIndex = (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7 // Monday = 0
        val minute = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
        val block = blocks.firstOrNull { (it.days shr dayIndex) and 1 == 1 && minute >= it.startMin && minute < it.endMin }
            ?: return null
        val end = (cal.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, block.endMin / 60)
            set(Calendar.MINUTE, block.endMin % 60)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        return Active(block.title, end.timeInMillis)
    }

    fun clock(millis: Long): String {
        val cal = Calendar.getInstance().apply { timeInMillis = millis }
        return String.format(java.util.Locale.ROOT, "%02d:%02d", cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE))
    }
}
