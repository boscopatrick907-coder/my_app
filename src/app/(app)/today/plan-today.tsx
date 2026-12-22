"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { markNoSpending, saveJournal, setHabitDone } from "@/app/plan-actions";
import { IconCheck, IconLink } from "@/components/icons";
import { lifeArea } from "@/lib/plan";
import type { HabitToday } from "@/lib/plan-queries";
import styles from "./plan-today.module.css";

type Journal = { wentWell: string; improve: string; topTask: string } | null;

/* ---------- top of the day: yesterday's top task, Sunday review, the code ---------- */

export function DayTop({
  day,
  isToday,
  topTask,
  extraAction,
  reviewDue,
  code,
  codeHabit,
}: {
  day: string;
  isToday: boolean;
  topTask: string | null;
  extraAction: { area: string; action: string } | null;
  reviewDue: boolean;
  code: string[];
  codeHabit: HabitToday | null;
}) {
  const [read, setRead] = useOptimistic(codeHabit?.done ?? false);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const markRead = () =>
    codeHabit &&
    start(async () => {
      setRead(true);
      const res = await setHabitDone(codeHabit.id, day, true);
      if (!res.ok) setError(res.error);
    });

  return (
    <div className={styles.top}>
      {reviewDue && isToday && (
        <Link href="/plan/review" className={styles.banner}>
          <b>It&apos;s Sunday: time for your 15-minute review</b>
          <span>Score each area, give the lowest one an extra action, and plan the week.</span>
        </Link>
      )}
      {(topTask || extraAction) && (
        <div className={styles.priorities}>
          {topTask && (
            <div>
              <small>{isToday ? "Today's top task" : "Top task for this day"}</small>
              <b>{topTask}</b>
            </div>
          )}
          {extraAction && (
            <div>
              <small>Extra action this week ({lifeArea(extraAction.area).name})</small>
              <b>{extraAction.action}</b>
            </div>
          )}
        </div>
      )}
      {code.length > 0 && (
        <details className={`card ${styles.code}`} open={!read}>
          <summary>
            <span>My code</span>
            {read && <small>Read {isToday ? "today" : "this day"}</small>}
          </summary>
          <ol>
            {code.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
          {codeHabit && !read && (
            <button type="button" className="btn btn-primary btn-sm" onClick={markRead}>
              <IconCheck width={16} height={16} />
              I&apos;ve read my code
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </details>
      )}
    </div>
  );
}

/* ---------- daily minimums and this week's habits ---------- */

type Patch = { id: string; done: boolean };

export function Minimums({ day, isToday, habits: initial, focus }: { day: string; isToday: boolean; habits: HabitToday[]; focus: string[] }) {
  const [habits, patch] = useOptimistic(initial, (state, p: Patch) =>
    state.map((h) =>
      h.id === p.id ? { ...h, done: p.done, weekCount: h.cadence === "week" ? h.weekCount + (p.done ? 1 : -1) : h.weekCount } : h,
    ),
  );
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = (h: HabitToday) =>
    start(async () => {
      setError(null);
      patch({ id: h.id, done: !h.done });
      const res = await setHabitDone(h.id, day, !h.done);
      if (!res.ok) setError(res.error);
    });
  const noSpend = () =>
    start(async () => {
      const res = await markNoSpending(day);
      if (!res.ok) setError(res.error);
    });

  const daily = habits.filter((h) => h.cadence === "day" && h.auto !== "code");
  const weekly = habits.filter((h) => h.cadence === "week");
  const rank = (a: string) => (focus.includes(a) ? focus.indexOf(a) : 10 + ["body", "mind", "mission", "money", "emotions", "people", "spirit", "rest"].indexOf(a));
  const areas = [...new Set(daily.map((h) => h.area))].sort((a, b) => rank(a) - rank(b));
  const done = daily.filter((h) => h.done).length;
  const missedTwice = daily.filter((h) => !h.done && h.missed === 2).length;

  return (
    <section className={styles.section} aria-labelledby="mins-title">
      <div className={styles.head}>
        <h2 id="mins-title">Daily minimums</h2>
        <span className="num">
          {done} of {daily.length} done
        </span>
      </div>
      <p className={styles.rule}>
        Small enough to do on a bad day. Never miss twice.
        {missedTwice > 0 && (
          <b className={styles.warnText}>
            {" "}
            {missedTwice === 1 ? "One minimum has" : `${missedTwice} minimums have`} been missed twice in a row.
          </b>
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className={styles.areas}>
        {areas.map((a) => {
          const list = daily.filter((h) => h.area === a);
          return (
            <div key={a} className={styles.area} data-focus={focus.includes(a) || undefined}>
              <h3>
                {lifeArea(a).name}
                {focus.includes(a) && <span className={styles.focusTag}>Focus</span>}
              </h3>
              <ul>
                {list.map((h) => (
                  <HabitRow key={h.id} h={h} onToggle={() => toggle(h)} isToday={isToday}>
                    {h.auto === "expense" && !h.done && (
                      <span className={styles.inlineActions}>
                        <Link href="/money" className={styles.miniLink}>
                          Log an expense
                        </Link>
                        <button type="button" className={styles.miniLink} onClick={noSpend}>
                          I spent nothing
                        </button>
                      </span>
                    )}
                    {h.auto === "journal" && !h.done && (
                      <a href="#journal" className={styles.miniLink}>
                        Write it below
                      </a>
                    )}
                  </HabitRow>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {weekly.length > 0 && (
        <>
          <div className={styles.head}>
            <h2>This week</h2>
            <span className="num">
              {weekly.filter((h) => h.weekCount >= h.target).length} of {weekly.length} reached
            </span>
          </div>
          <ul className={styles.weekly}>
            {weekly.map((h) => (
              <li key={h.id} data-reached={h.weekCount >= h.target || undefined}>
                <div className={styles.hText}>
                  <span className={styles.hTitle}>{h.title}</span>
                  <small>
                    {lifeArea(h.area).name}
                    <span className="num">
                      {" "}
                      ({Math.min(h.weekCount, h.target)} of {h.target})
                    </span>
                  </small>
                </div>
                <span className={styles.pips} aria-hidden="true">
                  {Array.from({ length: h.target }, (_, i) => (
                    <i key={i} data-on={i < h.weekCount || undefined} />
                  ))}
                </span>
                <button
                  type="button"
                  className="tick"
                  aria-pressed={h.done}
                  aria-label={`${h.title}: ${h.done ? "done" : "not done"} ${isToday ? "today" : "this day"}`}
                  onClick={() => toggle(h)}
                >
                  <IconCheck />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function HabitRow({ h, onToggle, isToday, children }: { h: HabitToday; onToggle: () => void; isToday: boolean; children?: React.ReactNode }) {
  return (
    <li className={styles.habit} data-done={h.done || undefined}>
      <div className={styles.hText}>
        <span className={styles.hTitle}>{h.title}</span>
        {(h.linked || (!h.done && h.missed > 0) || children) && (
          <span className={styles.meta}>
            {!h.done && h.missed === 2 && <span className={styles.missed2}>Missed twice: get back on it</span>}
            {!h.done && h.missed === 1 && <span className={styles.missed1}>Missed last time: don&apos;t miss twice</span>}
            {h.linked && (
              <span className={styles.linked}>
                <IconLink width={13} height={13} />
                Ticks {h.linked} in your timetable
              </span>
            )}
            {children}
          </span>
        )}
      </div>
      <button
        type="button"
        className="tick"
        aria-pressed={h.done}
        aria-label={`${h.title}: ${h.done ? "done" : "not done"} ${isToday ? "today" : "this day"}`}
        onClick={onToggle}
      >
        <IconCheck />
      </button>
    </li>
  );
}

/* ---------- the evening journal ---------- */

export function JournalCard({ day, isToday, journal }: { day: string; isToday: boolean; journal: Journal }) {
  const [editing, setEditing] = useState(!journal);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <section id="journal" className={`card ${styles.journal}`} aria-labelledby="journal-title">
      <div className={styles.head}>
        <h2 id="journal-title">{isToday ? "Tonight's journal" : "Journal"}</h2>
        {journal && !editing && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <form
          className={styles.jForm}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const input = { wentWell: String(f.get("wentWell")), improve: String(f.get("improve")), topTask: String(f.get("topTask")) };
            start(async () => {
              setError(null);
              const res = await saveJournal(day, input);
              if (res.ok) setEditing(false);
              else setError(res.error);
            });
          }}
        >
          <label className="field">
            What went well
            <textarea className="input" name="wentWell" rows={2} maxLength={500} defaultValue={journal?.wentWell} />
          </label>
          <label className="field">
            What to improve
            <textarea className="input" name="improve" rows={2} maxLength={500} defaultValue={journal?.improve} />
          </label>
          <label className="field">
            {isToday ? "Tomorrow's top task" : "Next day's top task"}
            <input className="input" name="topTask" maxLength={200} defaultValue={journal?.topTask} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className={styles.jActions}>
            {journal && (
              <button type="button" className="btn" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Saving…" : "Save journal"}
            </button>
          </div>
        </form>
      ) : (
        journal && (
          <dl className={styles.jView}>
            {journal.wentWell && (
              <>
                <dt>Went well</dt>
                <dd>{journal.wentWell}</dd>
              </>
            )}
            {journal.improve && (
              <>
                <dt>To improve</dt>
                <dd>{journal.improve}</dd>
              </>
            )}
            {journal.topTask && (
              <>
                <dt>Top task</dt>
                <dd>{journal.topTask}</dd>
              </>
            )}
          </dl>
        )
      )}
    </section>
  );
}
