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
    fun blocks(c: Context): List<Block> {
        val raw = prefs(c).getString("blocks", "[]") ?: "[]"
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
                    val blocks = JSONObject(body).getJSONArray("blocks")
                    prefs(app).edit().putString("blocks", blocks.toString()).putLong("lastSync", System.currentTimeMillis()).apply()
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
