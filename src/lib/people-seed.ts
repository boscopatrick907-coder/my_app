import "server-only";
import { and, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { habit, userPlan } from "@/db/schema";
import { nextStart } from "./people";
import { SEED_HABITS } from "./plan";

const AUTOS = [
  { title: "One real conversation with someone new", auto: "conversation" },
  { title: "Message or call family or a good friend", auto: "contact" },
];

/**
 * Adds the People upgrade to an account once: the people habits tick
 * themselves from what you log on People, the weekly confidence challenge is
 * added, and the 12-week ladder starts on the next Monday.
 */
export async function seedPeople(userId: string, today: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(userPlan)
      .set({ peopleSeeded: true, peopleStart: nextStart(today) })
      .where(and(eq(userPlan.userId, userId), eq(userPlan.peopleSeeded, false)))
      .returning({ userId: userPlan.userId });
    if (!claimed.length) return;

    for (const a of AUTOS)
      await tx
        .update(habit)
        .set({ auto: a.auto })
        .where(and(eq(habit.userId, userId), eq(habit.title, a.title)));

    const habits = await tx
      .select({ title: habit.title })
      .from(habit)
      .where(eq(habit.userId, userId));
    const titles = new Set(habits.map((h) => h.title));
    const missing = SEED_HABITS.filter(
      (h) => h.area === "people" && !h.block && !titles.has(h.title),
    );
    if (!missing.length) return;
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
  });
}
