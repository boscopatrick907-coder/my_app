import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DayBars } from "@/components/day-bars";
import { Motif } from "@/components/ndop";
import { Donut, type Slice } from "@/components/donut";
import chart from "@/components/charts.module.css";
import { AREAS, area } from "@/lib/areas";
import { addDays, DAY_NAMES, formatDay, nowIn, runsOn, weekdayIndex } from "@/lib/dates";
import { LEVELS, LIFE_AREAS } from "@/lib/plan";
import { getAreaStatus, getPlanBasics, minimumsByArea } from "@/lib/plan-queries";
import { getGoals, getHistory, streak, type DayScore } from "@/lib/queries";
import { getTz, getUser } from "@/lib/session";
import styles from "./dashboard.module.css";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <header className={styles.head}>
        <h1 className="display">Dashboard</h1>
        <p>Every kept day adds a motif. Here is the cloth so far, and where your time goes.</p>
      </header>
      <Suspense fallback={<DashSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

const fmtHours = (min: number) => {
  const h = min / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
};

const popcount = (n: number) => {
  let c = 0;
  for (let i = 0; i < 7; i++) if (n & (1 << i)) c++;
  return c;
};

async function Dashboard() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  const joined = new Date(user.createdAt).toISOString().slice(0, 10);
  const since = joined < today ? joined : today;
  const basics = await getPlanBasics(user.id, today);
  const [history, goals, levels, mins] = await Promise.all([
    getHistory(user.id, today, since),
    getGoals(user.id),
    getAreaStatus(user.id, today),
    minimumsByArea(user.id, addDays(today, -29), today, basics.planStart),
  ]);
  const { routine, days, ticks, from } = history;
  // Always show two full weeks; days before the account existed are blank.
  const last14: DayScore[] = [];
  for (let d = addDays(today, -13); d <= today; d = addDays(d, 1)) last14.push(days.find((x) => x.day === d) ?? { day: d, done: 0, total: 0, ratio: 0 });
  const blockArea = new Map(routine.map((b) => [b.id, b.area]));

  // Today, by area: what's done, plus what's left.
  const todayBlocks = routine.filter((b) => b.tracked && runsOn(b.days, today));
  const doneToday = new Set(ticks.filter((t) => t.day === today).map((t) => t.blockId));
  const todayDone = todayBlocks.filter((b) => doneToday.has(b.id));
  const todaySlices: Slice[] = [
    ...AREAS.filter((a) => todayBlocks.some((b) => b.area === a.id)).map((a) => ({
      key: a.id,
      label: a.name,
      value: todayDone.filter((b) => b.area === a.id).length,
      color: a.color,
      display: `${todayDone.filter((b) => b.area === a.id).length} of ${todayBlocks.filter((b) => b.area === a.id).length}`,
    })),
    { key: "left", label: "Still to do", value: todayBlocks.length - todayDone.length, color: "var(--empty)" },
  ];

  // The planned week, by area.
  const weekMin = new Map<string, number>();
  for (const b of routine) weekMin.set(b.area, (weekMin.get(b.area) ?? 0) + (b.endMin - b.startMin) * popcount(b.days));
  const weekTotal = [...weekMin.values()].reduce((a, v) => a + v, 0);
  const weekSlices: Slice[] = AREAS.map((a) => ({
    key: a.id,
    label: a.name,
    value: weekMin.get(a.id) ?? 0,
    color: a.color,
    display: fmtHours(weekMin.get(a.id) ?? 0),
  }));

  // Effort over the last 30 days, by area.
  const from30 = addDays(today, -29);
  const effort = new Map<string, number>();
  for (const t of ticks) {
    if (t.day < from30) continue;
    const ar = blockArea.get(t.blockId);
    if (ar) effort.set(ar, (effort.get(ar) ?? 0) + 1);
  }
  const effortTotal = [...effort.values()].reduce((a, v) => a + v, 0);
  const effortSlices: Slice[] = AREAS.map((a) => ({ key: a.id, label: a.name, value: effort.get(a.id) ?? 0, color: a.color }));

  // Headline numbers.
  const { current, best } = streak(days);
  const last30 = days.filter((d) => d.day >= from30);
  const due30 = last30.reduce((a, d) => a + d.total, 0);
  const done30 = last30.reduce((a, d) => a + d.done, 0);
  const goalAvg = goals.length ? goals.reduce((a, g) => a + g.progress, 0) / goals.length : 0;
  const todayRatio = todayBlocks.length ? todayDone.length / todayBlocks.length : 0;
  let minDone = 0;
  let minDue = 0;
  for (const m of mins.values()) {
    minDone += m.done;
    minDue += m.due;
  }
  const dayNumber = Math.max(1, Math.floor((Date.parse(today) - Date.parse(basics.planStart)) / 86_400_000) + 1);

  return (
    <div className={styles.grid}>
      <section className={styles.hero} aria-label="Your cloth">
        <div className={`ndop-texture ${styles.heroTex}`} aria-hidden="true" />
        <div className={styles.heroCopy}>
          <p className={styles.heroDay}>Day {dayNumber} of your plan</p>
          <p className={styles.streak}>
            <b className="figure num">{current}</b>
            <span>
              {current === 1 ? "good day in a row" : "good days in a row"}
              <small>Best run: {best}</small>
            </span>
          </p>
          <dl className={styles.heroStats}>
            <div>
              <dt>Today</dt>
              <dd className="num">{todayBlocks.length ? `${Math.round(todayRatio * 100)}%` : "Rest"}</dd>
            </div>
            <div>
              <dt>Blocks, 30 days</dt>
              <dd className="num">{due30 ? `${Math.round((done30 / due30) * 100)}%` : "–"}</dd>
            </div>
            <div>
              <dt>Minimums, 30 days</dt>
              <dd className="num">{minDue ? `${Math.round((minDone / minDue) * 100)}%` : "–"}</dd>
            </div>
            <div>
              <dt>{goals.length ? `${goals.length} goals` : "Goals"}</dt>
              <dd className="num">{goals.length ? `${Math.round(goalAvg * 100)}%` : "–"}</dd>
            </div>
          </dl>
        </div>
        <figure className={styles.cloth}>
          <figcaption>
            Your cloth, last 12 weeks
            <small>A good day is 80% or more of the timetable ticked.</small>
          </figcaption>
          <Calendar days={days} today={today} since={from} />
        </figure>
      </section>

      <section className={`card ${styles.donuts}`} aria-label="Breakdown by area">
        <Donut title="Today" slices={todaySlices} centerValue={`${todayDone.length}/${todayBlocks.length}`} centerLabel="blocks done" emptyText="Rest day" />
        <Donut title="Where my week goes" slices={weekSlices} centerValue={`${Math.round(weekTotal / 60)} h`} centerLabel="planned a week" emptyText="Add blocks to your timetable" />
        <Donut title="Effort, last 30 days" slices={effortSlices} centerValue={String(effortTotal)} centerLabel="blocks ticked" emptyText="Tick a block to start" />
      </section>

      <section className={`card ${styles.pad} ${styles.areasCard}`}>
        <div className={styles.rowHead}>
          <h2 className={chart.figTitle}>Daily minimums by life area, last 30 days</h2>
          <Link href="/plan" className="btn btn-sm">
            Open plan
          </Link>
        </div>
        <ul className={`${styles.goalBars} ${styles.areaBars}`}>
          {LIFE_AREAS.map((a) => {
            const m = mins.get(a.id);
            const pct = m && m.due ? Math.round((m.done / m.due) * 100) : null;
            const lv = levels.find((l) => l.id === a.id)?.level ?? 1;
            return (
              <li key={a.id}>
                <div className={styles.goalLine}>
                  <span className={styles.areaName}>
                    <span>{a.name}</span>
                    {basics.focus.includes(a.id) && <em className={styles.focusTag}>Focus</em>}
                  </span>
                  <b className="num">{pct === null ? "–" : `${pct}%`}</b>
                </div>
                <div className={styles.track} role="progressbar" aria-label={`${a.name}: daily minimums done`} aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100}>
                  {!!pct && <i style={{ width: `${pct}%` }} />}
                </div>
                <small className={styles.levelLine}>
                  <span className={styles.pips} aria-hidden="true">
                    {[1, 2, 3, 4].map((n) => (
                      <Motif key={n} kind={0} tone="light" on={n <= lv} className={styles.pip} />
                    ))}
                  </span>
                  Level {lv}: {LEVELS[lv - 1].name}
                </small>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`card ${styles.pad}`}>
        <DayBars days={last14} today={today} />
      </section>

      <section className={`card ${styles.pad}`}>
        <div className={styles.rowHead}>
          <h2 className={chart.figTitle}>Goals</h2>
          <Link href="/goals" className="btn btn-sm">
            Open goals
          </Link>
        </div>
        {goals.length === 0 ? (
          <div className={styles.emptyGoals}>
            <p>A goal turns an area into something you can finish: a project shipped, a client signed, an exam passed.</p>
            <Link href="/goals" className="btn btn-primary btn-sm">
              Set my first goal
            </Link>
          </div>
        ) : (
          <ul className={styles.goalBars}>
            {[...goals]
              .sort((a, b) => b.progress - a.progress)
              .map((g) => {
                const a = area(g.area);
                return (
                  <li key={g.id}>
                    <div className={styles.goalLine}>
                      <span>{g.title}</span>
                      <b className="num">{Math.round(g.progress * 100)}%</b>
                    </div>
                    <div className={styles.track} role="progressbar" aria-label={g.title} aria-valuenow={Math.round(g.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                      {g.progress > 0 && <i style={{ width: `${g.progress * 100}%`, background: a.color }} />}
                    </div>
                    <small>{a.name}</small>
                  </li>
                );
              })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Calendar({ days, today, since }: { days: DayScore[]; today: string; since: string }) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const start = addDays(today, -(weekdayIndex(today) + 77));
  const level = (r: number) => (r >= 1 ? 4 : r >= 0.8 ? 3 : r >= 0.4 ? 2 : r > 0 ? 1 : 0);
  const cells = [];
  for (let row = 0; row < 7; row++) {
    cells.push(
      <span key={`l${row}`} className={styles.calDay}>
        {row % 2 === 0 ? DAY_NAMES[row].slice(0, 3) : ""}
      </span>,
    );
    for (let col = 0; col < 12; col++) {
      const d = addDays(start, col * 7 + row);
      const s = byDay.get(d);
      const out = d > today || d < since;
      const rest = !out && s && s.total === 0;
      cells.push(
        <span
          key={d}
          className={styles.cell}
          data-out={out || rest || undefined}
          data-l={out || !s ? 0 : level(s.ratio)}
          title={out ? undefined : `${formatDay(d, { weekday: "short", day: "numeric", month: "short" })}: ${rest ? "nothing planned" : `${Math.round((s?.ratio ?? 0) * 100)}%`}`}
        />,
      );
    }
  }
  return (
    <>
      <div className={styles.cal} role="img" aria-label="Daily completion for the last 12 weeks">
        {cells}
      </div>
      <div className={styles.calKey} aria-hidden="true">
        <span>Nothing</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={styles.cell} data-l={l} />
        ))}
        <span>Every block</span>
      </div>
    </>
  );
}

function DashSkeleton() {
  return (
    <div className={styles.grid} aria-busy="true" aria-label="Loading dashboard">
      <div className={`skeleton ${styles.hero}`} style={{ height: 300 }} />
      <div className={`skeleton ${styles.donuts}`} style={{ height: 420 }} />
      <div className="skeleton" style={{ height: 260 }} />
      <div className="skeleton" style={{ height: 260 }} />
    </div>
  );
}
