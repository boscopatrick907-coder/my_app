package app.maapp

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class RulesTest {
    private fun at(h: Int, m: Int): Long = Calendar.getInstance().apply {
        set(2026, Calendar.DECEMBER, 31, h, m, 0); set(Calendar.MILLISECOND, 0) // a Thursday
    }.timeInMillis

    private val whatsapp = AppRule(limitMin = 30, messaging = true)
    private val chrome = AppRule(limitMin = 60)
    private val min = 60_000L

    private fun decide(
        rule: AppRule?,
        used: Long = 0,
        cls: String? = "com.whatsapp.Conversation",
        pass: Boolean = false,
        focus: Active? = null,
        blockedInFocus: Boolean = false,
        open: Boolean = false,
        next: Long? = null,
    ) = Rules.decide(cls, pass, focus, blockedInFocus, rule, used, open, next, at(10, 0))

    @Test fun freeMinutesCount() = assertEquals(Verdict.Allow(counts = true), decide(chrome, used = 59 * min))

    @Test fun limitBlocksUntilMidnight() {
        val v = decide(chrome, used = 60 * min) as Verdict.Block
        assertEquals(Reason.LIMIT, v.reason)
        assertEquals(Rules.midnightAfter(at(10, 0)), v.untilMillis)
    }

    @Test fun noRuleIsAllowed() = assertEquals(Verdict.Allow(), decide(null))

    @Test fun passWins() = assertEquals(Verdict.Allow(), decide(chrome, used = 99 * min, pass = true))

    @Test fun messagingAfterMinutesWaitsForNextBlock() {
        val v = decide(whatsapp, used = 30 * min, next = at(13, 0)) as Verdict.Block
        assertEquals(Reason.MESSAGING, v.reason)
        assertEquals("Opens at 13:00", v.title)
    }

    @Test fun messagingClosedWhenNoBlockLeft() {
        val v = decide(whatsapp, used = 30 * min) as Verdict.Block
        assertEquals("Closed for today", v.title)
    }

    @Test fun openBlockDoesNotUseMinutes() = assertEquals(Verdict.Allow(), decide(whatsapp, used = 0, open = true))

    @Test fun callsAlwaysGetThrough() {
        val focus = Active("Study", at(11, 0))
        assertEquals(
            Verdict.Allow(call = true),
            decide(whatsapp, used = 99 * min, cls = "com.whatsapp.voipcalling.VoipActivityV2", focus = focus, blockedInFocus = true),
        )
    }

    @Test fun focusBeatsFreeMinutes() {
        val v = decide(whatsapp, used = 0, focus = Active("Study", at(11, 0)), blockedInFocus = true) as Verdict.Block
        assertEquals(Reason.FOCUS, v.reason)
    }

    @Test fun callScreens() {
        assertTrue(Rules.isCallScreen("com.whatsapp.voipcalling.VoipActivityV2"))
        assertTrue(Rules.isCallScreen("com.whatsapp.calling.callscreen.CallScreenActivity"))
        assertFalse(Rules.isCallScreen("com.whatsapp.Conversation"))
        assertFalse(Rules.isCallScreen("com.whatsapp.HomeActivity"))
        assertFalse(Rules.isCallScreen(null))
    }

    @Test fun nextStart() {
        val replies = Block("Replies", 0b0011111, 13 * 60, 13 * 60 + 30)
        val business = Block("Business", 0b0011111, 20 * 60, 21 * 60)
        assertEquals(at(13, 0), Rules.nextStartToday(listOf(business, replies), at(10, 0)))
        assertEquals(at(20, 0), Rules.nextStartToday(listOf(business, replies), at(13, 10)))
        assertNull(Rules.nextStartToday(listOf(business, replies), at(21, 0)))
        assertTrue(Rules.inAny(listOf(replies), at(13, 10)))
        assertFalse(Rules.inAny(listOf(replies), at(13, 30)))
    }

    @Test fun labels() {
        assertEquals("30 minutes", Rules.minutesLabel(30))
        assertEquals("1 hour", Rules.minutesLabel(60))
        assertEquals("2 hours", Rules.minutesLabel(120))
        assertEquals("1 h 30 min", Rules.minutesLabel(90))
    }
}
