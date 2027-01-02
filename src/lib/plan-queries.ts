import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import {
  areaLevel,
  book,
  checkin,
  expense,
  habit,
  bookNote,
  habitCheck,
  interview,
  practiceCheck,
  readingLog,
  workoutLog,
  contactLog,
  challengeLog,
  journal,
  learnLog,
  monthPlan,
  projectShip,
  routineBlock,
  userPlan,
  weekPlan,
  weekScore,
  type Habit,
} from "@/db/schema";
import { addDays, dayIn, monthOf, runsOn, weekStart } from "./dates";
import { githubPushTimes } from "./github";
import { seedBody } from "./body-seed";
import { seedPeople } from "./people-seed";
import { seedBusiness } from "./business-seed";
import { seedMind } from "./mind-seed";
import { seedMission } from "./mission-seed";
import { getTz } from "./session";
import {
  DEFAULT_CODE,
  LIFE_AREAS,
  LIFE_AREA_IDS,
  SEED_BOOKS,
  SEED_HABITS,
  STARTING_FOCUS,
  WEEKS_TO_LEVEL_UP,
} from "./plan";

/**
 * Gives an account its copy of the life plan the first time it is needed:
 * the code, daily minimums (linked to matching timetable blocks), levels,
 * the reading list and this month's focus areas. Safe to call on every request.
 */
export const ensurePlan = cache(async (userId: string, today: string) => {
  const created = await db
    .insert(userPlan)
    .values({ userId, code: DEFAULT_CODE })
    .onConflictDoNothing()
    .returning({ userId: userPlan.userId });
  if (!created.length) return;
  const blocks = await db
    .select({ id: routineBlock.id, title: routineBlock.title })
    .from(routineBlock)
    .where(eq(routineBlock.userId, userId));
  const t0 = Date.now();
  await db.transaction(async (tx) => {
    await tx.insert(habit).values(
      SEED_HABITS.map((h, i) => ({
        userId,
        area: h.area,
        title: h.title,
        cadence: h.cadence ?? "day",
        target: h.target ?? 1,
        days: h.days ?? 127,
        blockId: h.block
          ? (blocks.find((b) => b.title === h.block)?.id ?? null)
          : null,
        auto: h.auto ?? null,
        position: i,
        createdAt: new Date(t0 + i),
      })),
    );
    await tx.insert(areaLevel).values(
      LIFE_AREA_IDS.map((area) => ({
        userId,
        area,
        level: 1,
        sinceWeek: weekStart(today),
      })),
    );
    await tx
      .insert(book)
      .values(SEED_BOOKS.map((b, i) => ({ userId, position: i, ...b })));
    await tx
      .insert(monthPlan)
      .values({ userId, month: monthOf(today), focus: STARTING_FOCUS })
      .onConflictDoNothing();
  });
});

/** The Mission, Money, Mind and Body upgrades, added once to accounts made before they existed (and to new ones). */
export const ensureMission = cache(async (userId: string, today: string) => {
  const [plan] = await db
    .select({
      seeded: userPlan.missionSeeded,
      business: userPlan.businessSeeded,
      mind: userPlan.mindSeeded,
      body: userPlan.bodySeeded,
      people: userPlan.peopleSeeded,
    })
    .from(userPlan)
    .where(eq(userPlan.userId, userId));
  if (plan && !plan.seeded) await seedMission(userId, today);
  if (plan && !plan.business) await seedBusiness(userId);
  if (plan && !plan.mind) await seedMind(userId);
  if (plan && !plan.body) await seedBody(userId, today);
  if (plan && !plan.people) await seedPeople(userId, today);
});

/* ---------- habits ---------- */

type DoneIndex = (h: Habit, day: string) => boolean;

/** Everything needed to tell whether a habit was done on any day in [from, to]. */
async function doneIndex(
  userId: string,
  habits: Habit[],
  from: string,
  to: string,
): Promise<DoneIndex> {
  const blockIds = [
    ...new Set(habits.map((h) => h.blockId).filter((b): b is string => !!b)),
  ];
  const wants = (a: string) => habits.some((h) => h.auto === a);
  const [
    checks,
    ticks,
    journals,
    spends,
    lines,
    ships,
    pushes,
    talks,
    reads,
    practised,
    ideas,
    workouts,
    contacts,
    challenges,
  ] = await Promise.all([
    db
      .select({ habitId: habitCheck.habitId, day: habitCheck.day })
      .from(habitCheck)
      .where(
        and(
          eq(habitCheck.userId, userId),
          gte(habitCheck.day, from),
          lte(habitCheck.day, to),
        ),
      ),
    blockIds.length
      ? db
          .select({ blockId: checkin.blockId, day: checkin.day })
          .from(checkin)
          .where(
            and(
              eq(checkin.userId, userId),
              inArray(checkin.blockId, blockIds),
              gte(checkin.day, from),
              lte(checkin.day, to),
            ),
          )
      : [],
    db
      .select({
        day: journal.day,
        a: journal.wentWell,
        b: journal.improve,
        c: journal.topTask,
      })
      .from(journal)
      .where(
        and(
          eq(journal.userId, userId),
          gte(journal.day, from),
          lte(journal.day, to),
        ),
      ),
    db
      .select({ day: expense.day })
      .from(expense)
      .where(
        and(
          eq(expense.userId, userId),
          gte(expense.day, from),
          lte(expense.day, to),
        ),
      ),
    wants("learnlog")
      ? db
          .select({ day: learnLog.day })
          .from(learnLog)
          .where(
            and(
              eq(learnLog.userId, userId),
              gte(learnLog.day, from),
              lte(learnLog.day, to),
            ),
          )
      : [],
    wants("ship")
      ? db
          .select({ day: projectShip.day })
          .from(projectShip)
          .where(
            and(
              eq(projectShip.userId, userId),
              gte(projectShip.day, from),
              lte(projectShip.day, to),
            ),
          )
      : [],
    wants("github") ? pushDays(userId) : new Set<string>(),
    wants("interview")
      ? db
          .select({ day: interview.day })
          .from(interview)
          .where(
            and(
              eq(interview.userId, userId),
              gte(interview.day, from),
              lte(interview.day, to),
            ),
          )
      : [],
    wants("reading")
      ? db
          .select({ day: readingLog.day })
          .from(readingLog)
          .where(
            and(
              eq(readingLog.userId, userId),
              gte(readingLog.day, from),
              lte(readingLog.day, to),
            ),
          )
      : [],
    wants("practice")
      ? db
          .select({ day: practiceCheck.day })
          .from(practiceCheck)
          .where(
            and(
              eq(practiceCheck.userId, userId),
              gte(practiceCheck.day, from),
              lte(practiceCheck.day, to),
            ),
          )
      : [],
    wants("idea")
      ? db
          .select({ day: bookNote.day })
          .from(bookNote)
          .where(
            and(
              eq(bookNote.userId, userId),
              gte(bookNote.day, from),
              lte(bookNote.day, to),
            ),
          )
      : [],
    wants("workout") || wants("strength") || wants("run")
      ? db
          .select({ day: workoutLog.day, kind: workoutLog.kind })
          .from(workoutLog)
          .where(
            and(
              eq(workoutLog.userId, userId),
              gte(workoutLog.day, from),
              lte(workoutLog.day, to),
            ),
          )
      : [],
    wants("conversation") || wants("contact")
      ? db
          .select({ day: contactLog.day, kind: contactLog.kind })
          .from(contactLog)
          .where(
            and(
              eq(contactLog.userId, userId),
              gte(contactLog.day, from),
              lte(contactLog.day, to),
            ),
          )
      : [],
    wants("challenge")
      ? db
          .select({ day: challengeLog.day })
          .from(challengeLog)
          .where(
            and(
              eq(challengeLog.userId, userId),
              gte(challengeLog.day, from),
              lte(challengeLog.day, to),
            ),
          )
      : [],
  ]);
  const checked = new Set(checks.map((c) => `${c.habitId}|${c.day}`));
  const ticked = new Set(ticks.map((t) => `${t.blockId}|${t.day}`));
  const journaled = new Set(
    journals.filter((j) => j.a || j.b || j.c).map((j) => j.day),
  );
  const logged = new Set(spends.map((s) => s.day));
  const learned = new Set(lines.map((l) => l.day));
  const shipped = new Set(ships.map((l) => l.day));
  const talked = new Set(talks.map((l) => l.day));
  const read = new Set(reads.map((l) => l.day));
  const didPractice = new Set(practised.map((l) => l.day));
  const noted = new Set(ideas.map((l) => l.day));
  const trained = new Set(workouts.map((l) => l.day));
  const strong = new Set(
    workouts
      .filter((l) => l.kind === "strength" || l.kind === "long")
      .map((l) => l.day),
  );
  const ran = new Set(
    workouts.filter((l) => l.kind === "run").map((l) => l.day),
  );
  const metNew = new Set(
    contacts.filter((c) => c.kind === "new").map((c) => c.day),
  );
  const kept = new Set(
    contacts.filter((c) => c.kind !== "new").map((c) => c.day),
  );
  const challenged = new Set(challenges.map((c) => c.day));
  return (h, day) =>
    checked.has(`${h.id}|${day}`) ||
    (!!h.blockId && ticked.has(`${h.blockId}|${day}`)) ||
    (h.auto === "journal" && journaled.has(day)) ||
    (h.auto === "expense" && logged.has(day)) ||
    (h.auto === "learnlog" && learned.has(day)) ||
    (h.auto === "ship" && shipped.has(day)) ||
    (h.auto === "github" && pushes.has(day)) ||
    (h.auto === "interview" && talked.has(day)) ||
    (h.auto === "reading" && read.has(day)) ||
    (h.auto === "practice" && didPractice.has(day)) ||
    (h.auto === "idea" && noted.has(day)) ||
    (h.auto === "workout" && trained.has(day)) ||
    (h.auto === "strength" && strong.has(day)) ||
    (h.auto === "run" && ran.has(day)) ||
    (h.auto === "conversation" && metNew.has(day)) ||
    (h.auto === "contact" && kept.has(day)) ||
    (h.auto === "challenge" && challenged.has(day));
}

/** Days (in the viewer's time zone) with a public push to GitHub; empty when no username is set or GitHub can't be reached. */
async function pushDays(userId: string): Promise<Set<string>> {
  const [[plan], tz] = await Promise.all([
    db
      .select({ login: userPlan.githubUser })
      .from(userPlan)
      .where(eq(userPlan.userId, userId)),
    getTz(),
  ]);
  if (!plan?.login) return new Set();
  const times = await githubPushTimes(plan.login);
  return new Set((times ?? []).map((t) => dayIn(tz, t)));
}

export type HabitToday = {
  id: string;
  area: string;
  title: string;
  cadence: "day" | "week";
  target: number;
  done: boolean;
  /** Weekly habits: days done this week, up to and including the day shown. */
  weekCount: number;
  /** Daily habits: 1 = missed the last due day, 2 = missed the last two. */
  missed: 0 | 1 | 2;
  linked: string | null;
  auto: string | null;
};

const firstDay = (h: Habit, planStart: string) => {
  const d = h.createdAt.toISOString().slice(0, 10);
  return d > planStart ? d : planStart;
};

export async function getHabitsForDay(
  userId: string,
  day: string,
  planStart: string,
) {
  const habits = await db
    .select()
    .from(habit)
    .where(eq(habit.userId, userId))
    .orderBy(asc(habit.position), asc(habit.createdAt));
  const blockTitles = new Map(
    (
      await db
        .select({ id: routineBlock.id, title: routineBlock.title })
        .from(routineBlock)
        .where(eq(routineBlock.userId, userId))
    ).map((b) => [b.id, b.title]),
  );
  const ws = weekStart(day);
  const from = addDays(day, -14) < ws ? addDays(day, -14) : ws;
  const isDone = await doneIndex(userId, habits, from, day);

  const out: HabitToday[] = [];
  for (const h of habits) {
    const start = firstDay(h, planStart);
    if (h.cadence === "week") {
      let count = 0;
      for (let d = ws; d <= day; d = addDays(d, 1)) if (isDone(h, d)) count++;
      out.push(base(h, isDone(h, day), count, 0));
      continue;
    }
    if (!runsOn(h.days, day)) continue;
    // "Never miss twice": look at the two previous days this habit was due.
    const prev: boolean[] = [];
    for (
      let d = addDays(day, -1);
      prev.length < 2 && d >= start && d >= from;
      d = addDays(d, -1)
    ) {
      if (runsOn(h.days, d)) prev.push(isDone(h, d));
    }
    const missed = prev[0] === false ? (prev[1] === false ? 2 : 1) : 0;
    out.push(base(h, isDone(h, day), 0, missed));
  }
  return out;

  function base(
    h: Habit,
    done: boolean,
    weekCount: number,
    missed: 0 | 1 | 2,
  ): HabitToday {
    return {
      id: h.id,
      area: h.area,
      title: h.title,
      cadence: h.cadence === "week" ? "week" : "day",
      target: h.target,
      done,
      weekCount,
      missed,
      linked: h.blockId ? (blockTitles.get(h.blockId) ?? null) : null,
      auto: h.auto,
    };
  }
}

/** Share of daily minimums done per area, from `from` to `to`. */
export async function minimumsByArea(
  userId: string,
  from: string,
  to: string,
  planStart: string,
) {
  const habits = (
    await db
      .select()
      .from(habit)
      .where(and(eq(habit.userId, userId), eq(habit.cadence, "day")))
  ).filter(Boolean);
  const isDone = await doneIndex(userId, habits, from, to);
  const res = new Map<string, { done: number; due: number }>();
  for (const h of habits) {
    const start = firstDay(h, planStart);
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (d < start || !runsOn(h.days, d)) continue;
      const r = res.get(h.area) ?? { done: 0, due: 0 };
      r.due++;
      if (isDone(h, d)) r.done++;
      res.set(h.area, r);
    }
  }
  return res;
}

/* ---------- plan settings ---------- */

export async function getPlanBasics(userId: string, today: string) {
  await ensurePlan(userId, today);
  await ensureMission(userId, today);
  const [[plan], months] = await Promise.all([
    db.select().from(userPlan).where(eq(userPlan.userId, userId)),
    db
      .select()
      .from(monthPlan)
      .where(
        and(eq(monthPlan.userId, userId), lte(monthPlan.month, monthOf(today))),
      )
      .orderBy(desc(monthPlan.month))
      .limit(1),
  ]);
  return {
    code: plan.code,
    monthlyBudget: plan.monthlyBudget,
    planStart: plan.createdAt.toISOString().slice(0, 10),
    focus: (months[0]?.focus ?? STARTING_FOCUS) as string[],
  };
}

export async function getJournal(userId: string, day: string) {
  const [j] = await db
    .select()
    .from(journal)
    .where(and(eq(journal.userId, userId), eq(journal.day, day)));
  return j
    ? { wentWell: j.wentWell, improve: j.improve, topTask: j.topTask }
    : null;
}

/* ---------- levels and reviews ---------- */

export type AreaStatus = {
  id: string;
  level: number;
  /** Who you're becoming here: your own words, or the plan's. */
  identity: string;
  /** Criteria for levels 1–4: your own words where you wrote them, else the plan's. */
  criteria: string[];
  customized: boolean;
  sinceWeek: string;
  /** Weeks in a row (ending this week or last week) that met the current level's criteria. */
  metInARow: number;
  canLevelUp: boolean;
  lastScore: number | null;
  prevScore: number | null;
};

export async function getAreaStatus(
  userId: string,
  today: string,
): Promise<AreaStatus[]> {
  const thisWeek = weekStart(today);
  const [levels, scores] = await Promise.all([
    db.select().from(areaLevel).where(eq(areaLevel.userId, userId)),
    db
      .select()
      .from(weekScore)
      .where(
        and(
          eq(weekScore.userId, userId),
          gte(weekScore.week, addDays(thisWeek, -7 * 26)),
        ),
      )
      .orderBy(desc(weekScore.week)),
  ]);
  return LIFE_AREAS.map((a) => {
    const lv = levels.find((l) => l.area === a.id);
    const level = lv?.level ?? 1;
    const since = lv?.sinceWeek ?? thisWeek;
    const mine = scores.filter((s) => s.area === a.id);
    let metInARow = 0;
    const latest = mine[0];
    if (latest && latest.week >= addDays(thisWeek, -7)) {
      let expect = latest.week;
      for (const s of mine) {
        if (s.week !== expect || s.week < since || !s.met) break;
        metInARow++;
        expect = addDays(expect, -7);
      }
    }
    const scored = mine.filter((s) => s.week <= thisWeek);
    const own = lv?.criteria ?? [];
    return {
      id: a.id,
      level,
      identity: lv?.identity || a.identity,
      criteria: a.levels.map((d, i) => own[i]?.trim() || d),
      customized: !!lv?.identity || own.some((c) => c?.trim()),
      sinceWeek: since,
      metInARow,
      canLevelUp: level < 4 && metInARow >= WEEKS_TO_LEVEL_UP,
      lastScore: scored[0]?.score ?? null,
      prevScore: scored[1]?.score ?? null,
    };
  });
}

export async function getWeekReview(userId: string, week: string) {
  const [scores, prev, [plan]] = await Promise.all([
    db
      .select()
      .from(weekScore)
      .where(and(eq(weekScore.userId, userId), eq(weekScore.week, week))),
    db
      .select()
      .from(weekScore)
      .where(
        and(
          eq(weekScore.userId, userId),
          eq(weekScore.week, addDays(week, -7)),
        ),
      ),
    db
      .select()
      .from(weekPlan)
      .where(and(eq(weekPlan.userId, userId), eq(weekPlan.week, week))),
  ]);
  return {
    scores: Object.fromEntries(
      scores.map((s) => [s.area, { score: s.score, met: s.met }]),
    ) as Record<string, { score: number; met: boolean }>,
    prev: Object.fromEntries(prev.map((s) => [s.area, s.score])) as Record<
      string,
      number
    >,
    extraArea: plan?.extraArea ?? null,
    extraAction: plan?.extraAction ?? "",
    plan: plan?.plan ?? "",
    done: scores.length > 0,
  };
}

export async function getWeekPlan(userId: string, week: string) {
  const [p] = await db
    .select()
    .from(weekPlan)
    .where(and(eq(weekPlan.userId, userId), eq(weekPlan.week, week)));
  return p ?? null;
}

/** Average area score per reviewed week, oldest first. */
export async function getScoreHistory(userId: string, since: string) {
  const rows = await db
    .select({
      week: weekScore.week,
      area: weekScore.area,
      score: weekScore.score,
    })
    .from(weekScore)
    .where(and(eq(weekScore.userId, userId), gte(weekScore.week, since)))
    .orderBy(asc(weekScore.week));
  return rows;
}

export async function getMonthPlan(userId: string, month: string) {
  const [m] = await db
    .select()
    .from(monthPlan)
    .where(and(eq(monthPlan.userId, userId), eq(monthPlan.month, month)));
  return m ?? null;
}

/* ---------- money ---------- */

export async function getMoney(userId: string, month: string) {
  const rows = await db
    .select()
    .from(expense)
    .where(
      and(
        eq(expense.userId, userId),
        gte(expense.day, `${month}-01`),
        lte(expense.day, `${month}-31`),
      ),
    )
    .orderBy(desc(expense.day), desc(expense.createdAt));
  const sum = (k: string) =>
    rows.filter((r) => r.kind === k).reduce((a, r) => a + r.amount, 0);
  return {
    rows,
    spent: sum("spent"),
    received: sum("received"),
    saved: sum("saved"),
  };
}

/* ---------- books ---------- */

export async function getBooks(userId: string) {
  return db
    .select()
    .from(book)
    .where(eq(book.userId, userId))
    .orderBy(asc(book.position), asc(book.createdAt));
}

export async function countBooksDone(userId: string, sinceDay: string) {
  const rows = await db
    .select({ id: book.id })
    .from(book)
    .where(
      and(
        eq(book.userId, userId),
        eq(book.status, "done"),
        gte(book.doneOn, sinceDay),
        ne(book.title, ""),
      ),
    );
  return rows.length;
}

export async function getHabitList(userId: string) {
  return db
    .select()
    .from(habit)
    .where(eq(habit.userId, userId))
    .orderBy(asc(habit.position), asc(habit.createdAt));
}
