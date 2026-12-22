package app.maapp

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.util.Calendar

class FocusTest {
    private val weekdays = 0b0011111
    private val study = Block("Study", weekdays, 4 * 60 + 30, 6 * 60 + 30)
    private val ai = Block("AI project", weekdays, 18 * 60 + 30, 20 * 60)
    private val saturday = Block("Saturday morning", 1 shl 5, 8 * 60, 12 * 60)
    private val blocks = listOf(study, ai, saturday)

    /** 2026-12-21 is a Monday. */
    private fun at(day: Int, h: Int, m: Int): Long =
        Calendar.getInstance().apply { clear(); set(2026, Calendar.DECEMBER, day, h, m) }.timeInMillis

    @Test fun insideStudyOnMonday() {
        val a = Focus.activeAt(blocks, 0, at(21, 5, 0))!!
        assertEquals("Study", a.title)
        assertEquals("06:30", Focus.clock(a.untilMillis))
    }

    @Test fun startIsInclusiveEndIsExclusive() {
        assertEquals("Study", Focus.activeAt(blocks, 0, at(21, 4, 30))?.title)
        assertNull(Focus.activeAt(blocks, 0, at(21, 6, 30)))
    }

    @Test fun eveningBlockOnFriday() {
        assertEquals("AI project", Focus.activeAt(blocks, 0, at(25, 19, 59))?.title)
    }

    @Test fun weekdayBlocksDoNotApplyOnSunday() {
        assertNull(Focus.activeAt(blocks, 0, at(27, 5, 0)))
    }

    @Test fun saturdayBlockOnlyOnSaturday() {
        assertEquals("Saturday morning", Focus.activeAt(blocks, 0, at(26, 9, 0))?.title)
        assertNull(Focus.activeAt(blocks, 0, at(21, 9, 0)))
    }

    @Test fun focusNowWinsAndOutsideBlocks() {
        val now = at(27, 15, 0)
        val a = Focus.activeAt(blocks, now + 25 * 60_000, now)!!
        assertEquals("Focus session", a.title)
        assertNull(Focus.activeAt(blocks, now - 1, now))
    }

    @Test fun nothingBetweenBlocks() {
        assertNull(Focus.activeAt(blocks, 0, at(22, 13, 0)))
    }
}
