import "server-only";
import { and, asc, eq, gte, lte, min } from "drizzle-orm";
import { db } from "@/db";
import { checkin, goal, measure, routineBlock, step, type Goal, type Measure, type RoutineBlock, type Step } from "@/db/schema";
import { addDays, runsOn } from "./dates";

export const GOOD_DAY = 0.8;
const HISTORY_DAYS = 84;

export async function getRoutine(userId: string): Promise<RoutineBlock[]> {
  return db
    .select()
    .from(routineBlock)
    .where(eq(routineBlock.userId, userId))
    .orderBy(asc(routineBlock.startMin), asc(routineBlock.createdAt));
}

export type DayBlock = RoutineBlock & { done: boolean; value: number | null };

/** The timetable for one day, with what has been ticked. */
export async function getDay(userId: string, day: string): Promise<DayBlock[]> {
  const [blocks, ticks] = await Promise.all([
    getRoutine(userId),
    db.select().from(checkin).where(and(eq(checkin.userId, userId), eq(checkin.day, day))),
  ]);
  const byBlock = new Map(ticks.map((t) => [t.blockId, t]));
  return blocks
    .filter((b) => runsOn(b.days, day))
    .map((b) => {
      const t = byBlock.get(b.id);
      return { ...b, done: !!t, value: t?.value ?? null };
    });
}

export type DayScore = { day: string; done: number; total: number; ratio: number };

export type History = {
  routine: RoutineBlock[];
  /** Oldest first, ending today. Days before the account existed are left out. */
  days: DayScore[];
  ticks: { blockId: string; day: string; value: number | null }[];
  /** First day in `days`. */
  from: string;
};

/** Completion per day over the last 12 weeks, scored against the current timetable. */
export async function getHistory(userId: string, today: string, since: string): Promise<History> {
  // Start at sign-up, or at the first check-in if one is older (e.g. ticks on a past day).
  const [{ first }] = await db.select({ first: min(checkin.day) }).from(checkin).where(eq(checkin.userId, userId));
  const start = first && first < since ? first : since;
  const from = [addDays(today, -(HISTORY_DAYS - 1)), start].sort()[1];
  const [routine, ticks] = await Promise.all([
    getRoutine(userId),
    db
      .select({ blockId: checkin.blockId, day: checkin.day, value: checkin.value })
      .from(checkin)
      .where(and(eq(checkin.userId, userId), gte(checkin.day, from), lte(checkin.day, today))),
  ]);
  const tracked = routine.filter((b) => b.tracked);
  const doneByDay = new Map<string, Set<string>>();
  for (const t of ticks) {
    if (!doneByDay.has(t.day)) doneByDay.set(t.day, new Set());
    doneByDay.get(t.day)!.add(t.blockId);
  }
  const days: DayScore[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const due = tracked.filter((b) => runsOn(b.days, d));
    const set = doneByDay.get(d);
    const done = set ? due.filter((b) => set.has(b.id)).length : 0;
    days.push({ day: d, done, total: due.length, ratio: due.length ? done / due.length : 0 });
  }
  return { routine, days, ticks, from };
}

export function streak(days: DayScore[]): { current: number; best: number } {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = d.ratio >= GOOD_DAY ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Today still counts as "in progress": the streak runs to yesterday if today isn't good yet.
  let current = 0;
  const last = days.length - 1;
  for (let i = days[last]?.ratio >= GOOD_DAY ? last : last - 1; i >= 0 && days[i].ratio >= GOOD_DAY; i--) current++;
  return { current, best };
}

export type GoalWithParts = Goal & {
  measures: (Measure & { value: number; progress: number })[];
  steps: Step[];
  progress: number;
};

/** All goals with measures (auto measures resolved from check-ins) and steps. */
export async function getGoals(userId: string): Promise<GoalWithParts[]> {
  const [goals, measures, steps, allTicks, routine] = await Promise.all([
    db.select().from(goal).where(eq(goal.userId, userId)).orderBy(asc(goal.createdAt)),
    db.select().from(measure).where(eq(measure.userId, userId)).orderBy(asc(measure.createdAt)),
    db.select().from(step).where(eq(step.userId, userId)).orderBy(asc(step.createdAt)),
    db.select({ blockId: checkin.blockId, day: checkin.day, value: checkin.value }).from(checkin).where(eq(checkin.userId, userId)),
    getRoutine(userId),
  ]);

  const count = new Map<string, number>();
  const sum = new Map<string, number>();
  const perDay = new Map<string, Set<string>>();
  for (const t of allTicks) {
    count.set(t.blockId, (count.get(t.blockId) ?? 0) + 1);
    sum.set(t.blockId, (sum.get(t.blockId) ?? 0) + (t.value ?? 0));
    if (!perDay.has(t.day)) perDay.set(t.day, new Set());
    perDay.get(t.day)!.add(t.blockId);
  }
  const tracked = routine.filter((b) => b.tracked);
  let goodDays = 0;
  for (const [day, set] of perDay) {
    const due = tracked.filter((b) => runsOn(b.days, day));
    if (due.length && due.filter((b) => set.has(b.id)).length / due.length >= GOOD_DAY) goodDays++;
  }

  const valueOf = (m: Measure) => {
    if (!m.source) return Number(m.current);
    if (m.source === "good-days") return goodDays;
    const [kind, id] = m.source.split(":");
    if (kind === "block") return count.get(id) ?? 0;
    if (kind === "block-sum") return sum.get(id) ?? 0;
    return Number(m.current);
  };

  return goals.map((g) => {
    const ms = measures
      .filter((m) => m.goalId === g.id)
      .map((m) => {
        const value = valueOf(m);
        return { ...m, value, progress: m.target > 0 ? Math.min(value / m.target, 1) : 0 };
      });
    return {
      ...g,
      measures: ms,
      steps: steps.filter((s) => s.goalId === g.id),
      progress: ms.length ? ms.reduce((a, m) => a + m.progress, 0) / ms.length : 0,
    };
  });
}
