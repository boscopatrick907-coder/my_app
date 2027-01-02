import "server-only";
import { and, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { book, habit, routineBlock, userPlan } from "@/db/schema";
import { EVERY_DAY } from "./dates";
import { LIBRARY, READING_QUEUE, shelfFor } from "./mind";
import { SEED_HABITS } from "./plan";

const SUN = 1 << 6;
const overlaps = (
  b: { startMin: number; endMin: number; days: number },
  s: number,
  e: number,
  days: number,
) => (b.days & days) !== 0 && b.startMin < e && s < b.endMin;

/**
 * Adds the Mind upgrade to an account once: 20 minutes of reading every
 * night (Screens off moves to 21:50) and an hour on Sunday, the reading
 * habits, a shelf on every book, the starting library, and the reading order
 * for January to June. Each step skips what the account already has.
 */
export async function seedMind(userId: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(userPlan)
      .set({ mindSeeded: true })
      .where(and(eq(userPlan.userId, userId), eq(userPlan.mindSeeded, false)))
      .returning({ userId: userPlan.userId });
    if (!claimed.length) return;

    /* timetable */
    const blocks = await tx
      .select()
      .from(routineBlock)
      .where(eq(routineBlock.userId, userId));
    if (!blocks.some((b) => b.title === "Mind reading")) {
      const screens = blocks.find(
        (b) =>
          b.title === "Screens off" && b.startMin === 1290 && b.endMin === 1320,
      );
      const others = blocks.filter((b) => b.id !== screens?.id);
      if (!others.some((b) => overlaps(b, 1290, 1310, EVERY_DAY))) {
        if (screens)
          await tx
            .update(routineBlock)
            .set({ startMin: 1310 })
            .where(eq(routineBlock.id, screens.id));
        await tx.insert(routineBlock).values({
          userId,
          title: "Mind reading",
          detail: "15 pages of my book, then one line of notes",
          area: "study",
          startMin: 1290,
          endMin: 1310,
          days: EVERY_DAY,
          unit: "pages",
          target: 15,
        });
      }
    }
    if (
      !blocks.some((b) => b.title === "Long read") &&
      !blocks.some((b) => overlaps(b, 900, 960, SUN))
    ) {
      await tx.insert(routineBlock).values({
        userId,
        title: "Long read",
        detail: "An hour with my book, notes at the end",
        area: "study",
        startMin: 900,
        endMin: 960,
        days: SUN,
        unit: "pages",
        target: 40,
      });
    }

    /* habits */
    const habits = await tx
      .select({ title: habit.title })
      .from(habit)
      .where(eq(habit.userId, userId));
    const titles = new Set(habits.map((h) => h.title));
    const missing = SEED_HABITS.filter(
      (h) => h.area === "mind" && h.auto && !titles.has(h.title),
    );
    if (missing.length) {
      const [{ last }] = await tx
        .select({ last: max(habit.position) })
        .from(habit)
        .where(eq(habit.userId, userId));
      const t0 = Date.now();
      await tx.insert(habit).values(
        missing.map((h, i) => ({
          userId,
          area: h.area,
          title: h.title,
          cadence: h.cadence ?? "day",
          target: h.target ?? 1,
          days: h.days ?? 127,
          blockId: null,
          auto: h.auto ?? null,
          position: (last ?? 0) + 1 + i,
          createdAt: new Date(t0 + i),
        })),
      );
    }

    /* library */
    const books = await tx.select().from(book).where(eq(book.userId, userId));
    for (const b of books.filter((b) => !b.shelf)) {
      await tx
        .update(book)
        .set({ shelf: shelfFor(b.title, b.area) })
        .where(eq(book.id, b.id));
    }
    const have = new Set(books.map((b) => b.title.toLowerCase()));
    const fresh = LIBRARY.filter((b) => !have.has(b.title.toLowerCase()));
    if (fresh.length) {
      await tx
        .insert(book)
        .values(
          fresh.map((b) => ({
            userId,
            title: b.title,
            author: b.author,
            shelf: b.shelf,
            area: "mind",
            note: b.note ?? "",
            position: 1000,
          })),
        );
    }
    // Reading order: the twelve for this half-year first, the rest keep their order after them.
    const all = await tx
      .select({
        id: book.id,
        title: book.title,
        position: book.position,
        status: book.status,
        createdAt: book.createdAt,
      })
      .from(book)
      .where(eq(book.userId, userId));
    const rank = (t: string) => {
      const i = READING_QUEUE.findIndex(
        (q) => q.toLowerCase() === t.toLowerCase(),
      );
      return i === -1 ? 100 : i;
    };
    const ordered = [...all].sort(
      (a, b) =>
        rank(a.title) - rank(b.title) ||
        a.position - b.position ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );
    for (const [i, b] of ordered.entries()) {
      if (b.position !== i)
        await tx.update(book).set({ position: i }).where(eq(book.id, b.id));
    }
  });
}
