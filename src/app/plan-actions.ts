"use server";

import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { areaLevel, book, checkin, expense, habit, habitCheck, journal, monthPlan, routineBlock, userPlan, weekPlan, weekScore } from "@/db/schema";
import { addDays, isDay, nowIn, runsOn, weekStart } from "@/lib/dates";
import { LIFE_AREA_IDS, WEEKS_TO_LEVEL_UP, lifeArea as lifeAreaInfo } from "@/lib/plan";
import { getAreaStatus } from "@/lib/plan-queries";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
const lifeArea = z.enum(LIFE_AREA_IDS as [string, ...string[]]);
const text = (max: number, label: string) => z.string().trim().min(1, `${label} can't be empty.`).max(max, `${label} is too long.`);

async function today() {
  return nowIn(await getTz()).day;
}

/* ---------- daily minimums and weekly habits ---------- */

/**
 * Tick or untick a habit for a day. A habit linked to a timetable block ticks
 * the block on days it runs, so the two never disagree.
 */
export async function setHabitDone(habitId: string, d: string, done: boolean) {
  return run(async (userId) => {
    uuid.parse(habitId);
    day.parse(d);
    if (d > (await today())) return fail("You can't tick a day that hasn't happened yet.");
    const [h] = await db.select().from(habit).where(and(eq(habit.id, habitId), eq(habit.userId, userId)));
    if (!h) return fail("That habit no longer exists.");
    const [block] = h.blockId
      ? await db.select().from(routineBlock).where(and(eq(routineBlock.id, h.blockId), eq(routineBlock.userId, userId)))
      : [];
    if (done) {
      if (block && block.tracked && runsOn(block.days, d)) {
        await db
          .insert(checkin)
          .values({ userId, blockId: block.id, day: d, value: block.unit ? block.target : null })
          .onConflictDoNothing();
      } else {
        await db.insert(habitCheck).values({ userId, habitId, day: d }).onConflictDoNothing();
      }
      return;
    }
    await db.delete(habitCheck).where(and(eq(habitCheck.habitId, habitId), eq(habitCheck.day, d)));
    if (block) await db.delete(checkin).where(and(eq(checkin.userId, userId), eq(checkin.blockId, block.id), eq(checkin.day, d)));
  });
}

const habitInput = z.object({
  area: lifeArea,
  title: text(140, "Habit"),
  cadence: z.enum(["day", "week"]),
  target: z.number().int().min(1).max(7).default(1),
});

export async function addHabit(input: z.input<typeof habitInput>) {
  return run(async (userId) => {
    const h = habitInput.parse(input);
    const [{ last }] = await db.select({ last: max(habit.position) }).from(habit).where(eq(habit.userId, userId));
    await db.insert(habit).values({ ...h, target: h.cadence === "week" ? h.target : 1, userId, position: (last ?? 0) + 1 });
  });
}

export async function updateHabit(id: string, input: z.input<typeof habitInput>) {
  return run(async (userId) => {
    uuid.parse(id);
    const h = habitInput.parse(input);
    await db
      .update(habit)
      .set({ ...h, target: h.cadence === "week" ? h.target : 1 })
      .where(and(eq(habit.id, id), eq(habit.userId, userId)));
  });
}

export async function deleteHabit(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(habit).where(and(eq(habit.id, id), eq(habit.userId, userId)));
  });
}

/* ---------- journal and code ---------- */

const journalInput = z.object({
  wentWell: z.string().trim().max(500),
  improve: z.string().trim().max(500),
  topTask: z.string().trim().max(200),
});

export async function saveJournal(d: string, input: z.input<typeof journalInput>) {
  return run(async (userId) => {
    day.parse(d);
    const j = journalInput.parse(input);
    if (!j.wentWell && !j.improve && !j.topTask) {
      await db.delete(journal).where(and(eq(journal.userId, userId), eq(journal.day, d)));
      return;
    }
    await db
      .insert(journal)
      .values({ userId, day: d, ...j })
      .onConflictDoUpdate({ target: [journal.userId, journal.day], set: { ...j, updatedAt: new Date() } });
  });
}

export async function saveCode(code: string) {
  return run(async (userId) => {
    const lines = z
      .string()
      .max(3000, "Your code is too long.")
      .parse(code)
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 20) return fail("Keep your code to 20 rules or fewer.");
    await db.update(userPlan).set({ code: lines.join("\n") }).where(eq(userPlan.userId, userId));
  });
}

/* ---------- weekly and monthly review ---------- */

const reviewInput = z.object({
  scores: z
    .array(z.object({ area: lifeArea, score: z.number().int().min(1).max(10), met: z.boolean() }))
    .length(LIFE_AREA_IDS.length, "Score every area."),
  extraArea: lifeArea.nullable(),
  extraAction: z.string().trim().max(200),
  plan: z.string().trim().max(2000),
});

export async function saveWeekReview(week: string, input: z.input<typeof reviewInput>) {
  return run(async (userId) => {
    day.parse(week);
    if (weekStart(week) !== week) return fail("Pick a week.");
    if (week > weekStart(await today())) return fail("That week hasn't started yet.");
    const r = reviewInput.parse(input);
    if (new Set(r.scores.map((s) => s.area)).size !== r.scores.length) return fail("Score every area once.");
    await db.transaction(async (tx) => {
      for (const s of r.scores) {
        await tx
          .insert(weekScore)
          .values({ userId, week, ...s })
          .onConflictDoUpdate({ target: [weekScore.userId, weekScore.week, weekScore.area], set: { score: s.score, met: s.met } });
      }
      const p = { extraArea: r.extraArea, extraAction: r.extraAction, plan: r.plan };
      await tx
        .insert(weekPlan)
        .values({ userId, week, ...p })
        .onConflictDoUpdate({ target: [weekPlan.userId, weekPlan.week], set: { ...p, updatedAt: new Date() } });
    });
  });
}

/** Move an area up one level. Only allowed after 4 weeks in a row that met the current level. */
export async function levelUp(area: string) {
  return run(async (userId) => {
    lifeArea.parse(area);
    const t = await today();
    const status = (await getAreaStatus(userId, t)).find((s) => s.id === area);
    if (!status) return fail("That area doesn't exist.");
    if (!status.canLevelUp)
      return fail(`Meet this level's criteria ${WEEKS_TO_LEVEL_UP} weeks in a row first (${status.metInARow} so far).`);
    await db
      .update(areaLevel)
      .set({ level: status.level + 1, sinceWeek: addDays(weekStart(t), 7), updatedAt: new Date() })
      .where(and(eq(areaLevel.userId, userId), eq(areaLevel.area, area)));
  });
}

const monthInput = z.object({
  focus: z.array(lifeArea).max(2, "Pick 2 focus areas at most."),
  sentence: z.string().trim().max(400),
});

export async function saveMonthPlan(month: string, input: z.input<typeof monthInput>) {
  return run(async (userId) => {
    z.string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(month);
    const m = monthInput.parse(input);
    await db
      .insert(monthPlan)
      .values({ userId, month, ...m })
      .onConflictDoUpdate({ target: [monthPlan.userId, monthPlan.month], set: { ...m, updatedAt: new Date() } });
  });
}

/* ---------- money ---------- */

const expenseInput = z.object({
  day,
  amount: z.number().int("Use whole francs.").positive("Enter an amount above 0.").max(1_000_000_000),
  note: z.string().trim().max(120),
  kind: z.enum(["spent", "received", "saved"]),
});

export async function addExpense(input: z.input<typeof expenseInput>) {
  return run(async (userId) => {
    const e = expenseInput.parse(input);
    if (e.day > (await today())) return fail("That day hasn't happened yet.");
    await db.insert(expense).values({ ...e, userId });
  });
}

export async function deleteExpense(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(expense).where(and(eq(expense.id, id), eq(expense.userId, userId)));
  });
}

export async function setBudget(amount: number | null) {
  return run(async (userId) => {
    const v = z.number().int().positive("Enter a budget above 0.").max(1_000_000_000).nullable().parse(amount);
    await db.update(userPlan).set({ monthlyBudget: v }).where(eq(userPlan.userId, userId));
  });
}

/** "I spent nothing today": counts as noting every expense. */
export async function markNoSpending(d: string) {
  return run(async (userId) => {
    day.parse(d);
    const habits = await db
      .select({ id: habit.id })
      .from(habit)
      .where(and(eq(habit.userId, userId), eq(habit.auto, "expense")));
    if (!habits.length) return fail("Add a daily minimum for noting expenses first.");
    await db
      .insert(habitCheck)
      .values(habits.map((h) => ({ userId, habitId: h.id, day: d })))
      .onConflictDoNothing();
  });
}

/* ---------- books ---------- */

const readingInput = z.object({
  title: text(160, "Title"),
  author: z.string().trim().max(120),
  area: lifeArea,
  kind: z.enum(["book", "article", "paper", "talk"]),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((u) => u === "" || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(u), "Paste a full link that starts with https://"),
  note: z.string().trim().max(160).default(""),
});

export async function addBook(input: z.input<typeof readingInput>) {
  return run(async (userId) => {
    const b = readingInput.parse(input);
    const [{ last }] = await db.select({ last: max(book.position) }).from(book).where(eq(book.userId, userId));
    await db.insert(book).values({ ...b, url: b.url || null, userId, position: (last ?? 0) + 1 });
  });
}

export async function updateBook(id: string, input: z.input<typeof readingInput>) {
  return run(async (userId) => {
    uuid.parse(id);
    const b = readingInput.parse(input);
    await db
      .update(book)
      .set({ ...b, url: b.url || null })
      .where(and(eq(book.id, id), eq(book.userId, userId)));
  });
}

export async function saveTakeaway(id: string, takeaway: string) {
  return run(async (userId) => {
    uuid.parse(id);
    const t = z.string().trim().max(600, "Keep it to a few sentences.").parse(takeaway);
    await db.update(book).set({ takeaway: t }).where(and(eq(book.id, id), eq(book.userId, userId)));
  });
}

export async function setBookStatus(id: string, status: "todo" | "reading" | "done") {
  return run(async (userId) => {
    uuid.parse(id);
    const s = z.enum(["todo", "reading", "done"]).parse(status);
    const [item] = await db.select({ kind: book.kind }).from(book).where(and(eq(book.id, id), eq(book.userId, userId)));
    if (!item) return fail("That item is no longer on your list.");
    if (s === "reading" && item.kind === "book") {
      // One book at a time: the one you were reading goes back on the list. Articles and papers don't count.
      await db
        .update(book)
        .set({ status: "todo" })
        .where(and(eq(book.userId, userId), eq(book.status, "reading"), eq(book.kind, "book")));
    }
    await db
      .update(book)
      .set({ status: s, doneOn: s === "done" ? await today() : null })
      .where(and(eq(book.id, id), eq(book.userId, userId)));
  });
}

export async function deleteBook(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(book).where(and(eq(book.id, id), eq(book.userId, userId)));
  });
}

/* ---------- your own identity and level criteria ---------- */

const areaInput = z.object({
  identity: z.string().trim().max(200, "Keep it to one sentence."),
  criteria: z.array(z.string().trim().max(200, "Keep each level to one sentence.")).length(4),
});

/** Saves your wording. Anything left empty, or the same as the plan's, follows the plan. */
export async function saveAreaDefinition(area: string, input: z.input<typeof areaInput>) {
  return run(async (userId) => {
    lifeArea.parse(area);
    const d = areaInput.parse(input);
    const def = lifeAreaInfo(area);
    const identity = d.identity === def.identity ? "" : d.identity;
    const criteria = d.criteria.map((c, i) => (c === def.levels[i] ? "" : c));
    const res = await db
      .update(areaLevel)
      .set({ identity, criteria: criteria.some(Boolean) ? criteria : [] })
      .where(and(eq(areaLevel.userId, userId), eq(areaLevel.area, area)))
      .returning({ area: areaLevel.area });
    if (!res.length) return fail("Open the Plan page once, then try again.");
  });
}
