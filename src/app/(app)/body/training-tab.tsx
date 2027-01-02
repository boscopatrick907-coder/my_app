"use client";

import { useState } from "react";
import {
  addTest,
  deleteTest,
  deleteWorkout,
  logWorkout,
  restartProgram,
  setRunDay,
} from "@/app/body-actions";
import { IconX } from "@/components/icons";
import {
  FEELS,
  PHASES,
  PROGRAM_WEEKS,
  RUN_PLAN,
  TEST_WEEKS,
  phaseOf,
  programWeek,
  sessionFor,
  type Session,
} from "@/lib/body";
import { addDays, formatDay, weekStart } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import styles from "./body.module.css";
import type { LogView, TestView } from "./types";

const short = (d: string) =>
  formatDay(d, { weekday: "short", day: "numeric", month: "short" });
const KIND_LABEL: Record<string, string> = {
  strength: "Strength",
  mobility: "Mobility",
  long: "Long session",
  run: "Run",
};

export function TrainingTab({
  today,
  start,
  runDay,
  logs,
  tests,
}: {
  today: string;
  start: string | null;
  runDay: string;
  logs: LogView[];
  tests: TestView[];
}) {
  const week = programWeek(start, today);
  const shownWeek = Math.max(1, week);
  const session = sessionFor(today, shownWeek, runDay);
  const todayLogs = logs.filter((l) => l.day === today);
  const mon = weekStart(today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const doneDays = new Set(logs.map((l) => l.day));
  const thisWeek = logs.filter((l) => l.day >= mon);
  const runs = logs.filter((l) => l.kind === "run" && start && l.day >= start);
  const monthPushups = logs
    .filter((l) => l.day.slice(0, 7) === today.slice(0, 7))
    .reduce((s, l) => s + (l.pushups ?? 0), 0);
  const testWeek = TEST_WEEKS.includes(week) || week === 0;
  const testedThisWeek = tests.some((t) => t.day >= mon);

  return (
    <div className={styles.tab}>
      <section className={styles.today} aria-labelledby="session-title">
        <small>
          {week === 0 && start
            ? `Program starts ${formatDay(start, { weekday: "long", day: "numeric", month: "long" })}. Try this one today.`
            : week > PROGRAM_WEEKS
              ? "12 weeks done: take the final test, then start again at a harder level"
              : `Week ${week} of ${PROGRAM_WEEKS} · ${PHASES[phaseOf(week)].name}`}
        </small>
        <h2 id="session-title">{session.name}</h2>
        <p className={styles.format}>{session.format}</p>
        {session.exercises.length > 0 && (
          <ol className={styles.exercises}>
            {session.exercises.map((e) => (
              <li key={e.name}>
                <span>
                  <b>{e.name}</b>
                  {e.how && <small>{e.how}</small>}
                </span>
                {e.dose && <b className="num">{e.dose}</b>}
              </li>
            ))}
          </ol>
        )}
        {todayLogs.length > 0 ? (
          <Done logs={todayLogs} session={session} today={today} week={week} />
        ) : (
          <LogForm session={session} today={today} week={week} />
        )}
      </section>

      <div className={styles.runDay}>
        <span>Weekly run on</span>
        <RunDaySwitch runDay={runDay} />
      </div>

      <section className={styles.section} aria-labelledby="week-title">
        <div className={styles.sectionHead}>
          <h2 id="week-title">This week</h2>
          <span className="num">{thisWeek.length} workouts logged</span>
        </div>
        <ol className={styles.week}>
          {weekDays.map((d) => {
            const s = sessionFor(d, Math.max(1, programWeek(start, d)), runDay);
            return (
              <li
                key={d}
                data-today={d === today || undefined}
                data-done={doneDays.has(d) || undefined}
                data-rest={s.kind === "rest" || undefined}
              >
                <small>{formatDay(d, { weekday: "short" })}</small>
                <b>{s.id === "rest" ? "–" : s.id === "R" ? "Run" : s.id}</b>
              </li>
            );
          })}
        </ol>
        <p className={styles.note}>
          A, B, C: strength · M: mobility · L: Saturday long session · Run: the
          weekly run.
        </p>
      </section>

      <dl className={styles.kpis}>
        <div>
          <dt>Runs in the program</dt>
          <dd className="num">
            {runs.length}
            <small>This week&apos;s run: {runFor(shownWeek)}</small>
          </dd>
        </div>
        <div>
          <dt>Push-ups this month</dt>
          <dd className="num">{monthPushups}</dd>
        </div>
      </dl>

      <Tests tests={tests} today={today} due={testWeek && !testedThisWeek} />

      <details className={styles.more}>
        <summary>The whole program</summary>
        <div className={styles.overview}>
          {PHASES.map((p) => (
            <p key={p.name}>
              <b>
                Weeks {p.weeks[0]}–{p.weeks[1]}: {p.name}.
              </b>{" "}
              {p.goal}
            </p>
          ))}
          <p>
            <b>Every week:</b> strength Monday, Wednesday and Friday in the
            10-minute morning block, mobility Tuesday and Thursday, a 30-minute
            session Saturday at 07:00, and one run on{" "}
            {runDay === "thu" ? "Thursday" : "Sunday"}.
          </p>
          <h3 className={styles.sub}>The run, week by week</h3>
          <ol className={styles.runPlan}>
            {RUN_PLAN.map((r, i) => (
              <li key={r} data-now={i + 1 === week || undefined}>
                <span className="num">Week {i + 1}</span> {r}
              </li>
            ))}
          </ol>
          <p className={styles.note}>
            Too hard? Repeat the week. Pain in a joint (not just tired muscles):
            stop and rest it.
          </p>
          <Restart />
        </div>
      </details>

      {logs.length > 0 && (
        <section className={styles.section} aria-labelledby="log-title">
          <h2 id="log-title">Recent workouts</h2>
          <ul className={styles.log}>
            {logs.slice(0, 10).map((l) => (
              <LogRow key={l.id} l={l} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const runFor = (week: number) =>
  RUN_PLAN[Math.min(Math.max(week, 1), RUN_PLAN.length) - 1];

function LogForm({
  session,
  today,
  week,
}: {
  session: Session;
  today: string;
  week: number;
}) {
  const [feel, setFeel] = useState("ok");
  const [rounds, setRounds] = useState(5);
  const save = useSubmit();
  if (session.kind === "rest")
    return (
      <p className={styles.format}>
        Rest is part of the program. A walk counts.
      </p>
    );
  const isRun = session.kind === "run";
  const kind = session.kind as "strength" | "mobility" | "long" | "run";
  const pushupsFor = (r: number) => Math.round((session.pushups * r) / 5);
  return (
    <form
      className={styles.logForm}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const n = (k: string) => {
          const v = String(f.get(k) ?? "")
            .replace(",", ".")
            .trim();
          return v ? Number(v) : null;
        };
        const km = n("km");
        save.submit(() =>
          logWorkout({
            day: today,
            kind,
            session: session.id,
            week: week || null,
            rounds: isRun || kind === "mobility" ? null : rounds,
            minutes: isRun
              ? n("minutes")
              : kind === "long"
                ? 30
                : kind === "mobility"
                  ? 10
                  : 10,
            meters: km !== null ? Math.round(km * 1000) : null,
            pushups: isRun ? null : n("pushups"),
            feel: feel as "easy" | "ok" | "hard",
            note: "",
          }),
        );
      }}
    >
      {isRun ? (
        <div className={styles.logRow}>
          <label className="field">
            Minutes
            <input
              className="input"
              name="minutes"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              autoComplete="off"
            />
          </label>
          <label className="field">
            Km (if you know)
            <input
              className="input"
              name="km"
              inputMode="decimal"
              autoComplete="off"
            />
          </label>
        </div>
      ) : (
        kind !== "mobility" && (
          <div className={styles.logRow}>
            <label className="field">
              Rounds done
              <select
                className="input"
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            {session.pushups > 0 && (
              <label className="field">
                Push-ups in total
                <input
                  key={rounds}
                  className="input"
                  name="pushups"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  defaultValue={pushupsFor(rounds)}
                  autoComplete="off"
                />
              </label>
            )}
          </div>
        )
      )}
      <div
        className={styles.feel}
        role="radiogroup"
        aria-label="How did it feel?"
      >
        {FEELS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={feel === x.id}
            onClick={() => setFeel(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={save.pending}>
        {save.pending ? "Saving…" : isRun ? "Save the run" : "Done"}
      </button>
    </form>
  );
}

function Done({
  logs,
  session,
  today,
  week,
}: {
  logs: LogView[];
  session: Session;
  today: string;
  week: number;
}) {
  const [again, setAgain] = useState(false);
  const l = logs[0];
  const feel = FEELS.find((f) => f.id === l.feel)?.label ?? "";
  if (again) return <LogForm session={session} today={today} week={week} />;
  return (
    <div className={styles.doneBox}>
      <b>Done today</b>
      <span>
        {l.kind === "run"
          ? `${l.minutes} min${l.meters ? `, ${(l.meters / 1000).toFixed(1)} km` : ""}`
          : l.rounds
            ? `${l.rounds} rounds`
            : KIND_LABEL[l.kind]}
        {l.pushups ? `, ${l.pushups} push-ups` : ""}
        {feel ? ` · ${feel}` : ""}
      </span>
      {l.feel === "easy" && (
        <small>
          Felt easy: next time, slow the reps down or add 2 per set.
        </small>
      )}
      {l.feel === "hard" && (
        <small>
          Too hard: repeat this week&apos;s version until it feels right.
        </small>
      )}
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => setAgain(true)}
      >
        Change
      </button>
    </div>
  );
}

function RunDaySwitch({ runDay }: { runDay: string }) {
  const act = useSubmit();
  return (
    <span className={styles.seg} role="radiogroup" aria-label="Run day">
      {[
        { id: "thu", label: "Thursday" },
        { id: "sun", label: "Sunday" },
      ].map((d) => (
        <button
          key={d.id}
          type="button"
          role="radio"
          aria-checked={runDay === d.id}
          disabled={act.pending}
          onClick={() => act.submit(() => setRunDay(d.id))}
        >
          {d.label}
        </button>
      ))}
    </span>
  );
}

function Tests({
  tests,
  today,
  due,
}: {
  tests: TestView[];
  today: string;
  due: boolean;
}) {
  const [open, setOpen] = useState(false);
  const save = useSubmit(() => setOpen(false));
  const del = useSubmit();
  const first = tests[0];
  const last = tests[tests.length - 1];
  const delta = (a: number | null | undefined, b: number | null | undefined) =>
    a != null && b != null && tests.length > 1 ? b - a : null;
  return (
    <section className={styles.section} aria-labelledby="test-title">
      <div className={styles.sectionHead}>
        <h2 id="test-title">The test</h2>
        <span>Weeks 1, 5, 9 and 13</span>
      </div>
      {due && !open && (
        <p className={styles.due}>
          Test this week: it takes 15 minutes and shows how far you&apos;ve
          come.
        </p>
      )}
      {last && (
        <dl className={styles.testKpis}>
          {[
            {
              label: "Push-ups in a row",
              v: last.pushups,
              d: delta(first.pushups, last.pushups),
            },
            {
              label: "Plank (s)",
              v: last.plankSec,
              d: delta(first.plankSec, last.plankSec),
            },
            {
              label: "Squats in 60 s",
              v: last.squats,
              d: delta(first.squats, last.squats),
            },
            {
              label: "Run without stopping (min)",
              v: last.runMin,
              d: delta(first.runMin, last.runMin),
            },
          ].map((k) => (
            <div key={k.label}>
              <dt>{k.label}</dt>
              <dd className="num">
                {k.v ?? "–"}
                {k.d !== null && k.d !== 0 && (
                  <small data-up={k.d > 0 || undefined}>
                    {k.d > 0 ? `+${k.d}` : k.d} since the first test
                  </small>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {open ? (
        <form
          className={`card ${styles.form}`}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const n = (k: string) =>
              String(f.get(k) ?? "").trim() ? Number(f.get(k)) : null;
            save.submit(() =>
              addTest({
                day: String(f.get("day")),
                pushups: n("pushups"),
                plankSec: n("plank"),
                squats: n("squats"),
                runMin: n("run"),
                weightKg: n("weight"),
              }),
            );
          }}
        >
          <p className={styles.note}>
            Warm up 5 minutes. Rest 3 minutes between tests. Good form only: a
            rep with sagging hips doesn&apos;t count.
          </p>
          <div className={styles.formRow}>
            <label className="field">
              Push-ups in a row
              <input
                className="input"
                name="pushups"
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>
            <label className="field">
              Longest plank (seconds)
              <input
                className="input"
                name="plank"
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>
            <label className="field">
              Squats in 60 seconds
              <input
                className="input"
                name="squats"
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>
            <label className="field">
              Minutes run without stopping
              <input
                className="input"
                name="run"
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>
            <label className="field">
              Weight in kg (optional)
              <input
                className="input"
                name="weight"
                inputMode="numeric"
                pattern="[0-9]*"
              />
            </label>
            <label className="field">
              Day
              <input
                className="input"
                name="day"
                type="date"
                defaultValue={today}
                max={today}
                required
              />
            </label>
          </div>
          {save.error && (
            <p className="error" role="alert">
              {save.error}
            </p>
          )}
          <div className={styles.rowActions}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={save.pending}
            >
              Save the results
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className={`btn ${due ? "btn-primary" : ""}`}
          onClick={() => setOpen(true)}
        >
          Take the test
        </button>
      )}
      {tests.length > 0 && (
        <details className={styles.more}>
          <summary>All results ({tests.length})</summary>
          <ul className={styles.log}>
            {[...tests].reverse().map((t) => (
              <li key={t.id}>
                <span>
                  <b>{short(t.day)}</b>
                  <small className="num">
                    {[
                      t.pushups != null && `${t.pushups} push-ups`,
                      t.plankSec != null && `${t.plankSec}s plank`,
                      t.squats != null && `${t.squats} squats`,
                      t.runMin != null && `${t.runMin} min run`,
                      t.weightKg != null && `${t.weightKg} kg`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </small>
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete the test of ${short(t.day)}`}
                  disabled={del.pending}
                  onClick={() => {
                    if (confirm("Delete these results?"))
                      del.submit(() => deleteTest(t.id));
                  }}
                >
                  <IconX />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function LogRow({ l }: { l: LogView }) {
  const del = useSubmit();
  return (
    <li>
      <span>
        <b>
          {short(l.day)}: {KIND_LABEL[l.kind] ?? l.kind}
          {l.session && l.session.length === 1 && "ABC".includes(l.session)
            ? ` ${l.session}`
            : ""}
        </b>
        <small className="num">
          {[
            l.rounds && `${l.rounds} rounds`,
            l.kind === "run" && l.minutes && `${l.minutes} min`,
            l.meters && `${(l.meters / 1000).toFixed(1)} km`,
            l.pushups && `${l.pushups} push-ups`,
            FEELS.find((f) => f.id === l.feel)?.label,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Delete the workout of ${short(l.day)}`}
        disabled={del.pending}
        onClick={() => {
          if (confirm("Delete this workout?"))
            del.submit(() => deleteWorkout(l.id));
        }}
      >
        <IconX />
      </button>
    </li>
  );
}

function Restart() {
  const act = useSubmit();
  return (
    <div className={styles.rowActions}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={act.pending}
        onClick={() => {
          if (
            confirm(
              "Start the 12 weeks again from this Monday? Your logs stay.",
            )
          )
            act.submit(() => restartProgram("this"));
        }}
      >
        Restart from this Monday
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={act.pending}
        onClick={() => {
          if (confirm("Start the 12 weeks again next Monday? Your logs stay."))
            act.submit(() => restartProgram("next"));
        }}
      >
        Restart next Monday
      </button>
    </div>
  );
}
