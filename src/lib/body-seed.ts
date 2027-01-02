import "server-only";
import { and, eq, max } from "drizzle-orm";
import { db } from "@/db";
import {
  bodyItem,
  groomTask,
  habit,
  routineBlock,
  userPlan,
} from "@/db/schema";
import {
  SEED_CARE_ITEMS,
  SEED_GROOMING,
  SEED_WARDROBE,
  nextStart,
} from "./body";
import { SEED_HABITS } from "./plan";

const SAT = 1 << 5;
const SUN = 1 << 6;
const overlaps = (
  b: { startMin: number; endMin: number; days: number },
  s: number,
  e: number,
  days: number,
) => (b.days & days) !== 0 && b.startMin < e && s < b.endMin;

const RENAMES = [
  {
    from: "20 min workout or brisk walk",
    to: "Today's home workout",
    auto: "workout",
    target: 1,
  },
  {
    from: "Workout: 3 rounds",
    to: "3 strength sessions",
    auto: "strength",
    target: 3,
  },
];

/**
 * Adds the Body upgrade to an account once: the morning Push-ups block becomes
 * the Home workout (its push-up count and goal keep working), a Saturday long
 * session and a Sunday run are added where free, the body habits are updated,
 * and the grooming schedule, care products and wardrobe lists are added.
 */
export async function seedBody(userId: string, today: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(userPlan)
      .set({ bodySeeded: true, bodyStart: nextStart(today) })
      .where(and(eq(userPlan.userId, userId), eq(userPlan.bodySeeded, false)))
      .returning({ userId: userPlan.userId });
    if (!claimed.length) return;

    const blocks = await tx
      .select()
      .from(routineBlock)
      .where(eq(routineBlock.userId, userId));
    await tx
      .update(routineBlock)
      .set({
        title: "Home workout",
        detail: "Today's session is on the Body page",
      })
      .where(
        and(
          eq(routineBlock.userId, userId),
          eq(routineBlock.title, "Push-ups"),
        ),
      );
    if (
      !blocks.some((b) => b.title === "Saturday long session") &&
      !blocks.some((b) => overlaps(b, 420, 450, SAT))
    ) {
      await tx.insert(routineBlock).values({
        userId,
        title: "Saturday long session",
        detail: "30 minutes: warm-up, Session A and B, stretch",
        area: "body",
        startMin: 420,
        endMin: 450,
        days: SAT,
      });
    }
    if (
      !blocks.some((b) => b.title === "Run") &&
      !blocks.some((b) => overlaps(b, 390, 435, SUN))
    ) {
      await tx.insert(routineBlock).values({
        userId,
        title: "Run",
        detail: "The weekly run (or Thursday, if you ran then)",
        area: "body",
        startMin: 390,
        endMin: 435,
        days: SUN,
      });
    }

    for (const r of RENAMES) {
      await tx
        .update(habit)
        .set({ title: r.to, auto: r.auto, target: r.target })
        .where(and(eq(habit.userId, userId), eq(habit.title, r.from)));
    }
    const habits = await tx
      .select({ title: habit.title })
      .from(habit)
      .where(eq(habit.userId, userId));
    const titles = new Set(habits.map((h) => h.title));
    const missing = SEED_HABITS.filter(
      (h) => h.area === "body" && !h.block && !titles.has(h.title),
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

    const [hasGroom] = await tx
      .select({ id: groomTask.id })
      .from(groomTask)
      .where(eq(groomTask.userId, userId))
      .limit(1);
    if (!hasGroom)
      await tx
        .insert(groomTask)
        .values(SEED_GROOMING.map((g, i) => ({ userId, position: i, ...g })));
    const [hasItem] = await tx
      .select({ id: bodyItem.id })
      .from(bodyItem)
      .where(eq(bodyItem.userId, userId))
      .limit(1);
    if (!hasItem) {
      await tx
        .insert(bodyItem)
        .values([
          ...SEED_CARE_ITEMS.map((c, i) => ({
            userId,
            list: "care",
            position: i,
            ...c,
          })),
          ...SEED_WARDROBE.map((w, i) => ({
            userId,
            list: "wardrobe",
            position: i,
            ...w,
          })),
        ]);
    }
  });
}
