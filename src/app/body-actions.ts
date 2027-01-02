"use server";

import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bodyItem,
  bodyTest,
  checkin,
  groomTask,
  routineBlock,
  userPlan,
  workoutLog,
} from "@/db/schema";
import { nextStart } from "@/lib/body";
import { isDay, nowIn, weekStart, weekdayIndex } from "@/lib/dates";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
const count = (max: number) => z.number().int().min(0).max(max).nullable();

async function today() {
  return nowIn(await getTz()).day;
}

/** The timetable block a workout of this kind ticks on that day. */
async function blockFor(userId: string, kind: string, d: string) {
  const title =
    kind === "run"
      ? "Run"
      : kind === "long"
        ? "Saturday long session"
        : "Home workout";
  const w = weekdayIndex(d);
  const blocks = await db
    .select({
      id: routineBlock.id,
      days: routineBlock.days,
      title: routineBlock.title,
    })
    .from(routineBlock)
    .where(eq(routineBlock.userId, userId));
  return (
    blocks.find((b) => b.title === title && b.days & (1 << w)) ??
    (kind !== "strength"
      ? blocks.find((b) => b.title === "Home workout" && b.days & (1 << w))
      : undefined) ??
    null
  );
}

const workoutInput = z.object({
  day,
  kind: z.enum(["strength", "mobility", "long", "run"]),
  session: z.string().max(4),
  week: z.number().int().min(0).max(60).nullable(),
  rounds: count(20),
  minutes: count(600),
  meters: count(100_000),
  pushups: count(2000),
  feel: z.enum(["easy", "ok", "hard"]),
  note: z.string().trim().max(300),
});

/** Logs a workout (one per kind a day: logging again replaces it) and ticks its timetable block. */
export async function logWorkout(input: z.input<typeof workoutInput>) {
  return run(async (userId) => {
    const w = workoutInput.parse(input);
    if (w.day > (await today())) return fail("That day hasn't come yet.");
    const block = await blockFor(userId, w.kind, w.day);
    await db.transaction(async (tx) => {
      await tx
        .delete(workoutLog)
        .where(
          and(
            eq(workoutLog.userId, userId),
            eq(workoutLog.day, w.day),
            eq(workoutLog.kind, w.kind),
          ),
        );
      await tx.insert(workoutLog).values({ ...w, userId });
      if (block) {
        const value = w.pushups && w.pushups > 0 ? w.pushups : null;
        await tx
          .insert(checkin)
          .values({ userId, blockId: block.id, day: w.day, value })
          .onConflictDoUpdate({
            target: [checkin.userId, checkin.blockId, checkin.day],
            set: { value },
          });
      }
    });
  });
}

export async function deleteWorkout(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    const [w] = await db
      .select()
      .from(workoutLog)
      .where(and(eq(workoutLog.id, id), eq(workoutLog.userId, userId)));
    if (!w) return;
    const block = await blockFor(userId, w.kind, w.day);
    await db.transaction(async (tx) => {
      await tx.delete(workoutLog).where(eq(workoutLog.id, id));
      if (block)
        await tx
          .delete(checkin)
          .where(
            and(
              eq(checkin.userId, userId),
              eq(checkin.blockId, block.id),
              eq(checkin.day, w.day),
            ),
          );
    });
  });
}

export async function setRunDay(runDay: string) {
  return run(async (userId) => {
    const r = z.enum(["thu", "sun"]).parse(runDay);
    await db
      .update(userPlan)
      .set({ runDay: r })
      .where(eq(userPlan.userId, userId));
  });
}

/** Starts the 12 weeks again: this Monday, or next Monday from Thursday on. */
export async function restartProgram(when: "this" | "next") {
  return run(async (userId) => {
    const w = z.enum(["this", "next"]).parse(when);
    const d = await today();
    const start = w === "this" ? weekStart(d) : nextStart(d);
    await db
      .update(userPlan)
      .set({ bodyStart: start })
      .where(eq(userPlan.userId, userId));
  });
}

const testInput = z.object({
  day,
  pushups: count(500),
  plankSec: count(3600),
  squats: count(500),
  runMin: count(600),
  weightKg: z.number().int().min(25).max(300).nullable(),
});

export async function addTest(input: z.input<typeof testInput>) {
  return run(async (userId) => {
    const t = testInput.parse(input);
    if (t.day > (await today())) return fail("That day hasn't come yet.");
    if (
      [t.pushups, t.plankSec, t.squats, t.runMin, t.weightKg].every(
        (v) => v === null,
      )
    )
      return fail("Fill in at least one result.");
    await db.insert(bodyTest).values({ ...t, userId });
  });
}

export async function deleteTest(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(bodyTest)
      .where(and(eq(bodyTest.id, id), eq(bodyTest.userId, userId)));
  });
}

/* ---------- grooming ---------- */

export async function groomDone(id: string, on?: string) {
  return run(async (userId) => {
    uuid.parse(id);
    const d = on ? day.parse(on) : await today();
    await db
      .update(groomTask)
      .set({ lastDone: d })
      .where(and(eq(groomTask.id, id), eq(groomTask.userId, userId)));
  });
}

const groomInput = z.object({
  title: z.string().trim().min(1, "Name it first.").max(80),
  everyDays: z.number().int().min(1, "At least every day.").max(365),
});

export async function addGroom(input: z.input<typeof groomInput>) {
  return run(async (userId) => {
    const g = groomInput.parse(input);
    const [{ last }] = await db
      .select({ last: max(groomTask.position) })
      .from(groomTask)
      .where(eq(groomTask.userId, userId));
    await db
      .insert(groomTask)
      .values({ ...g, userId, position: (last ?? 0) + 1 });
  });
}

export async function updateGroom(
  id: string,
  input: z.input<typeof groomInput>,
) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .update(groomTask)
      .set(groomInput.parse(input))
      .where(and(eq(groomTask.id, id), eq(groomTask.userId, userId)));
  });
}

export async function deleteGroom(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(groomTask)
      .where(and(eq(groomTask.id, id), eq(groomTask.userId, userId)));
  });
}

/* ---------- wardrobe and care products ---------- */

const itemInput = z.object({
  list: z.enum(["wardrobe", "care"]),
  category: z.string().trim().max(40),
  name: z.string().trim().min(1, "Name it first.").max(120),
});

export async function addItem(input: z.input<typeof itemInput>) {
  return run(async (userId) => {
    const i = itemInput.parse(input);
    const [{ last }] = await db
      .select({ last: max(bodyItem.position) })
      .from(bodyItem)
      .where(eq(bodyItem.userId, userId));
    await db
      .insert(bodyItem)
      .values({ ...i, userId, status: "need", position: (last ?? 0) + 1 });
  });
}

export async function updateItem(
  id: string,
  patch: { status?: string; priceFcfa?: number | null },
) {
  return run(async (userId) => {
    uuid.parse(id);
    const p = z
      .object({
        status: z.enum(["check", "have", "need"]).optional(),
        priceFcfa: z
          .number()
          .int()
          .min(0)
          .max(10_000_000)
          .nullable()
          .optional(),
      })
      .parse(patch);
    await db
      .update(bodyItem)
      .set(p)
      .where(and(eq(bodyItem.id, id), eq(bodyItem.userId, userId)));
  });
}

export async function deleteItem(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(bodyItem)
      .where(and(eq(bodyItem.id, id), eq(bodyItem.userId, userId)));
  });
}
