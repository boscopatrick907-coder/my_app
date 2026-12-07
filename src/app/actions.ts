"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { checkin, goal, measure, routineBlock, step } from "@/db/schema";
import { AREA_IDS } from "@/lib/areas";
import { isDay, parseTime } from "@/lib/dates";
import { getUserId } from "@/lib/session";
import { starterGoals } from "@/lib/starter";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

async function requireUser() {
  const id = await getUserId();
  if (!id) throw new Error("Your session has ended. Sign in again.");
  return id;
}

/** Runs a mutation for the signed-in user and refreshes the page. */
async function run(fn: (userId: string) => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    const userId = await requireUser();
    const res = await fn(userId);
    if (res && !res.ok) return res;
    refresh();
    return ok;
  } catch (err) {
    if (err instanceof z.ZodError) return fail(err.issues[0]?.message ?? "Check the values and try again.");
    console.error(err);
    return fail(err instanceof Error && err.message.startsWith("Your session") ? err.message : "Could not save. Try again.");
  }
}

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
const areaId = z.enum(AREA_IDS as [string, ...string[]]);
const text = (max: number, label: string) => z.string().trim().min(1, `${label} can't be empty.`).max(max, `${label} is too long.`);

/* ---------- check-ins ---------- */

export async function setCheckin(blockId: string, d: string, done: boolean, value?: number | null) {
  return run(async (userId) => {
    uuid.parse(blockId);
    day.parse(d);
    const [block] = await db
      .select({ id: routineBlock.id })
      .from(routineBlock)
      .where(and(eq(routineBlock.id, blockId), eq(routineBlock.userId, userId)));
    if (!block) return fail("That block no longer exists.");
    if (!done) {
      await db.delete(checkin).where(and(eq(checkin.userId, userId), eq(checkin.blockId, blockId), eq(checkin.day, d)));
      return;
    }
    const v = value == null ? null : z.number().int().min(0).max(100000).parse(value);
    await db
      .insert(checkin)
      .values({ userId, blockId, day: d, value: v })
      .onConflictDoUpdate({ target: [checkin.userId, checkin.blockId, checkin.day], set: { value: v } });
  });
}

/* ---------- goals ---------- */

const goalInput = z.object({
  title: text(120, "Goal"),
  why: z.string().trim().max(200).default(""),
  area: areaId,
  dueDate: z.union([day, z.literal("")]).transform((v) => v || null),
});

export async function createGoal(input: z.input<typeof goalInput> & { measures?: { title: string; target: number; unit: string }[] }) {
  return run(async (userId) => {
    const g = goalInput.parse(input);
    const ms = z
      .array(z.object({ title: text(120, "Measure"), target: z.number().positive("Targets must be above 0."), unit: z.string().trim().max(30) }))
      .max(10)
      .parse(input.measures ?? []);
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(goal).values({ ...g, userId }).returning({ id: goal.id });
      if (ms.length) await tx.insert(measure).values(ms.map((m, i) => ({ ...m, goalId: row.id, userId, createdAt: new Date(Date.now() + i) })));
    });
  });
}

export async function updateGoal(id: string, input: z.input<typeof goalInput>) {
  return run(async (userId) => {
    uuid.parse(id);
    const g = goalInput.parse(input);
    await db.update(goal).set(g).where(and(eq(goal.id, id), eq(goal.userId, userId)));
  });
}

export async function deleteGoal(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(goal).where(and(eq(goal.id, id), eq(goal.userId, userId)));
  });
}

export async function loadStarterGoals(year: number) {
  return run(async (userId) => {
    z.number().int().min(2020).max(2100).parse(year);
    const existing = await db.select({ id: goal.id }).from(goal).where(eq(goal.userId, userId)).limit(1);
    if (existing.length) return fail("You already have goals.");
    const blocks = await db.select({ id: routineBlock.id, title: routineBlock.title }).from(routineBlock).where(eq(routineBlock.userId, userId));
    const resolve = (source?: string) => {
      if (!source || source === "good-days") return source ?? null;
      const [kind, title] = source.split(":");
      const b = blocks.find((x) => x.title === title);
      return b ? `${kind}:${b.id}` : null;
    };
    // Rows written in one transaction share now(), so give each its own time to keep the plan's order.
    const t0 = Date.now();
    let n = 0;
    const at = () => new Date(t0 + n++);
    await db.transaction(async (tx) => {
      for (const s of starterGoals(year)) {
        const [row] = await tx
          .insert(goal)
          .values({ userId, title: s.title, why: s.why, area: s.area, dueDate: s.due, createdAt: at() })
          .returning({ id: goal.id });
        await tx.insert(measure).values(
          s.measures.map((m) => ({
            goalId: row.id,
            userId,
            title: m.title,
            target: m.target,
            unit: m.unit,
            current: m.current ?? 0,
            source: resolve(m.source),
            createdAt: at(),
          })),
        );
        if (s.steps.length) await tx.insert(step).values(s.steps.map((title) => ({ goalId: row.id, userId, title, createdAt: at() })));
      }
    });
  });
}

/* ---------- measures ---------- */

const measureInput = z.object({
  title: text(120, "Measure"),
  target: z.number().positive("Targets must be above 0.").max(1e9),
  unit: z.string().trim().max(30).default(""),
  source: z
    .string()
    .regex(/^(good-days|block:[0-9a-f-]{36}|block-sum:[0-9a-f-]{36})$/)
    .nullable()
    .default(null),
});

async function ownsGoal(userId: string, goalId: string) {
  const [g] = await db.select({ id: goal.id }).from(goal).where(and(eq(goal.id, goalId), eq(goal.userId, userId)));
  return !!g;
}

async function ownsBlockSource(userId: string, source: string | null) {
  if (!source || source === "good-days") return true;
  const id = source.split(":")[1];
  const [b] = await db.select({ id: routineBlock.id }).from(routineBlock).where(and(eq(routineBlock.id, id), eq(routineBlock.userId, userId)));
  return !!b;
}

export async function addMeasure(goalId: string, input: z.input<typeof measureInput>) {
  return run(async (userId) => {
    uuid.parse(goalId);
    const m = measureInput.parse(input);
    if (!(await ownsGoal(userId, goalId))) return fail("That goal no longer exists.");
    if (!(await ownsBlockSource(userId, m.source))) return fail("That timetable block no longer exists.");
    await db.insert(measure).values({ ...m, goalId, userId });
  });
}

export async function updateMeasure(id: string, input: z.input<typeof measureInput>) {
  return run(async (userId) => {
    uuid.parse(id);
    const m = measureInput.parse(input);
    if (!(await ownsBlockSource(userId, m.source))) return fail("That timetable block no longer exists.");
    await db.update(measure).set(m).where(and(eq(measure.id, id), eq(measure.userId, userId)));
  });
}

export async function setMeasureValue(id: string, value: number) {
  return run(async (userId) => {
    uuid.parse(id);
    const v = z.number().min(0, "Values can't be negative.").max(1e9).parse(value);
    await db.update(measure).set({ current: v }).where(and(eq(measure.id, id), eq(measure.userId, userId)));
  });
}

export async function deleteMeasure(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(measure).where(and(eq(measure.id, id), eq(measure.userId, userId)));
  });
}

/* ---------- steps ---------- */

export async function addStep(goalId: string, title: string) {
  return run(async (userId) => {
    uuid.parse(goalId);
    const t = text(200, "Step").parse(title);
    if (!(await ownsGoal(userId, goalId))) return fail("That goal no longer exists.");
    await db.insert(step).values({ goalId, userId, title: t });
  });
}

export async function setStepDone(id: string, done: boolean) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .update(step)
      .set({ done, doneAt: done ? new Date() : null })
      .where(and(eq(step.id, id), eq(step.userId, userId)));
  });
}

export async function deleteStep(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(step).where(and(eq(step.id, id), eq(step.userId, userId)));
  });
}

export async function clearDoneSteps(goalId: string) {
  return run(async (userId) => {
    uuid.parse(goalId);
    await db.delete(step).where(and(eq(step.goalId, goalId), eq(step.userId, userId), eq(step.done, true)));
  });
}

/* ---------- timetable ---------- */

const blockInput = z
  .object({
    title: text(80, "Name"),
    detail: z.string().trim().max(200).default(""),
    area: areaId,
    start: z.string(),
    end: z.string(),
    days: z.number().int().min(1, "Pick at least one day.").max(127),
    tracked: z.boolean(),
    unit: z.string().trim().max(20).default(""),
    target: z.number().int().min(0).max(100000).nullable().default(null),
  })
  .transform((b, ctx) => {
    const startMin = parseTime(b.start);
    const endMin = parseTime(b.end);
    if (startMin == null || endMin == null) {
      ctx.addIssue({ code: "custom", message: "Use times like 18:30." });
      return z.NEVER;
    }
    if (endMin <= startMin) {
      ctx.addIssue({ code: "custom", message: "The end time must be after the start time." });
      return z.NEVER;
    }
    const unit = b.unit || null;
    return {
      title: b.title,
      detail: b.detail,
      area: b.area,
      startMin,
      endMin,
      days: b.days,
      tracked: b.tracked,
      unit,
      target: unit ? b.target : null,
    };
  });

export async function createBlock(input: z.input<typeof blockInput>) {
  return run(async (userId) => {
    await db.insert(routineBlock).values({ ...blockInput.parse(input), userId });
  });
}

export async function updateBlock(id: string, input: z.input<typeof blockInput>) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .update(routineBlock)
      .set(blockInput.parse(input))
      .where(and(eq(routineBlock.id, id), eq(routineBlock.userId, userId)));
  });
}

export async function deleteBlock(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    // Measures that counted this block fall back to manual values.
    const sources = [`block:${id}`, `block-sum:${id}`];
    await db.transaction(async (tx) => {
      await tx
        .update(measure)
        .set({ source: null })
        .where(and(eq(measure.userId, userId), inArray(measure.source, sources)));
      await tx.delete(routineBlock).where(and(eq(routineBlock.id, id), eq(routineBlock.userId, userId)));
    });
  });
}
