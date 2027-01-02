"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { markNoSpending, saveJournal, setHabitDone } from "@/app/plan-actions";
import { IconCheck, IconLink } from "@/components/icons";
import { lifeArea } from "@/lib/plan";
import type { HabitToday } from "@/lib/plan-queries";
import { LineForm } from "../mission/learn-tab";
import { PageForm, PracticeCard } from "../mind/parts";
import { GroomDue } from "../body/groom-due";
import { BirthdayNotice, ContactDue, MetMini } from "../people/today-parts";
import type { PeopleToday } from "@/lib/people-queries";
import styles from "./plan-today.module.css";

type Journal = { wentWell: string; improve: string; topTask: string } | null;

/* ---------- top of the day: yesterday's top task, Sunday review, the code ---------- */

export function DayTop({
  isToday,
  topTask,
  extraAction,
  reviewDue,
}: {
  isToday: boolean;
  topTask: string | null;
  extraAction: { area: string; action: string } | null;
  reviewDue: boolean;
}) {
  if (!(reviewDue && isToday) && !topTask && !extraAction) return null;
  return (
    <div className={styles.top}>
      {reviewDue && isToday && (
        <Link href="/plan/review" className={styles.banner}>
          <b>It&apos;s Sunday: time for your 15-minute review</b>
          <span>
            Score each area, give the lowest one an extra action, and plan the
            week.
          </span>
        </Link>
      )}
      {(topTask || extraAction) && (
        <div className={styles.priorities}>
          {topTask && (
            <div>
              <small>
                {isToday ? "Today's top task" : "Top task for this day"}
              </small>
              <b>{topTask}</b>
            </div>
          )}
          {extraAction && (
            <div>
              <small>
                Extra action this week ({lifeArea(extraAction.area).name})
              </small>
              <b>{extraAction.action}</b>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- my code: a short read each morning ---------- */

function CodeCheck({
  day,
  isToday,
  code,
  codeHabit,
}: {
  day: string;
  isToday: boolean;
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
    <details className={`card ${styles.code}`} data-read={read || undefined}>
      <summary>
        <span>Read my code</span>
        <small>
          {read
            ? `Read ${isToday ? "today" : "this day"}`
            : `${code.length} lines, 1 minute`}
        </small>
      </summary>
      <ol>
        {code.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
      {codeHabit && !read && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={markRead}
        >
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
  );
}

/* ---------- daily minimums and this week's habits ---------- */

type Patch = { id: string; done: boolean };

type ReadingToday = {
  book: {
    id: string;
    title: string;
    page: number;
    pages: number | null;
  } | null;
  readToday: { pages: number; toPage: number } | null;
  practice: {
    id: string;
    text: string;
    bookTitle: string;
    days: string[];
  } | null;
  idea: { text: string; bookTitle: string } | null;
};

export function Minimums({
  day,
  isToday,
  habits: initial,
  focus,
  code,
  learnLine = "",
  reading,
  body,
  people,
}: {
  day: string;
  isToday: boolean;
  habits: HabitToday[];
  focus: string[];
  code: string[];
  /** Today's "what I learned" line, if written. */
  learnLine?: string;
  /** The book you're reading, the practice from it and a note to reread. */
  reading?: ReadingToday;
  /** Today's workout and the grooming that's due. */
  people?: PeopleToday;
  body?: {
    session: { id: string; name: string; kind: string };
    done: boolean;
    due: { id: string; title: string }[];
  };
}) {
  const [habits, patch] = useOptimistic(initial, (state, p: Patch) =>
    state.map((h) =>
      h.id === p.id
        ? {
            ...h,
            done: p.done,
            weekCount:
              h.cadence === "week"
                ? h.weekCount + (p.done ? 1 : -1)
                : h.weekCount,
          }
        : h,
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

  const codeHabit = habits.find((h) => h.auto === "code") ?? null;
  // Minimums tied to a timetable block tick themselves there, so they aren't listed twice.
  const auto = habits.filter(
    (h) => h.cadence === "day" && h.auto !== "code" && h.linked,
  );
  const daily = habits.filter(
    (h) => h.cadence === "day" && h.auto !== "code" && !h.linked,
  );
  const weekly = habits.filter((h) => h.cadence === "week");
  const rank = (a: string) =>
    focus.includes(a)
      ? focus.indexOf(a)
      : 10 +
        [
          "body",
          "mind",
          "mission",
          "money",
          "people",
          "spirit",
          "rest",
        ].indexOf(a);
  const ordered = [...daily].sort(
    (a, b) => Number(a.done) - Number(b.done) || rank(a.area) - rank(b.area),
  );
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
      {code.length > 0 && (
        <CodeCheck
          day={day}
          isToday={isToday}
          code={code}
          codeHabit={codeHabit}
        />
      )}
      <p className={styles.rule}>
        Small enough to do on a bad day. Never miss twice.
        {missedTwice > 0 && (
          <b className={styles.warnText}>
            {" "}
            {missedTwice === 1
              ? "One minimum has"
              : `${missedTwice} minimums have`}{" "}
            been missed twice in a row.
          </b>
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className={styles.flat}>
        {ordered.map((h) => (
          <HabitRow
            key={h.id}
            h={h}
            areaName={lifeArea(h.area).name}
            focus={focus.includes(h.area)}
            onToggle={() => toggle(h)}
            isToday={isToday}
          >
            {h.auto === "expense" && !h.done && (
              <span className={styles.inlineActions}>
                <Link href="/money#expenses" className={styles.miniLink}>
                  Log an expense
                </Link>
                <button
                  type="button"
                  className={styles.miniLink}
                  onClick={noSpend}
                >
                  I spent nothing
                </button>
              </span>
            )}
            {h.auto === "journal" && !h.done && (
              <a href="#journal" className={styles.miniLink}>
                Open the journal
              </a>
            )}
            {h.auto === "learnlog" &&
              (learnLine ? (
                <span className={styles.learned}>
                  &ldquo;{learnLine}&rdquo;
                </span>
              ) : (
                <span className={styles.lineBox}>
                  <LineForm day={day} value="" />
                </span>
              ))}
            {h.auto === "workout" && !h.done && body && (
              <Link href="/body" className={styles.miniLink}>
                {body.session.kind === "rest"
                  ? "Rest day: a walk counts, log it on Body"
                  : `${body.session.name}: open it`}
              </Link>
            )}
            {h.auto === "reading" &&
              (reading?.book ? (
                <span className={styles.readBox}>
                  <span className={styles.readTitle}>
                    {reading.book.title}
                    {reading.readToday
                      ? `: ${reading.readToday.pages} pages read, now on page ${reading.readToday.toPage}`
                      : reading.book.pages
                        ? `, page ${reading.book.page} of ${reading.book.pages}`
                        : ""}
                  </span>
                  {isToday && (
                    <PageForm
                      key={reading.readToday?.toPage ?? "none"}
                      bookId={reading.book.id}
                      page={reading.book.page}
                      pages={reading.book.pages}
                      day={day}
                      compact
                    />
                  )}
                </span>
              ) : (
                <Link href="/mind" className={styles.miniLink}>
                  Pick the book to read
                </Link>
              ))}
            {h.auto === "contact" &&
              !h.done &&
              people &&
              (people.due.length && isToday ? (
                <ContactDue due={people.due} />
              ) : (
                <Link href="/people" className={styles.miniLink}>
                  Log it on People
                </Link>
              ))}
            {h.auto === "conversation" && !h.done && isToday && <MetMini />}
            {h.auto === "github" && !h.done && (
              <Link href="/mission#build" className={styles.miniLink}>
                Ticks itself when you push
              </Link>
            )}
          </HabitRow>
        ))}
      </ul>

      {people && people.birthdays.length > 0 && isToday && (
        <BirthdayNotice birthdays={people.birthdays} />
      )}

      {body && body.due.length > 0 && isToday && (
        <GroomDue day={day} due={body.due} />
      )}

      {(reading?.practice || reading?.idea) && (
        <div className={styles.fromReading}>
          {reading.practice && (
            <PracticeCard
              id={reading.practice.id}
              text={reading.practice.text}
              bookTitle={reading.practice.bookTitle}
              today={day}
              days={reading.practice.days}
              showEnd={false}
            />
          )}
          {reading.idea && (
            <figure className={styles.rereadIdea}>
              <figcaption>
                To reread today, from {reading.idea.bookTitle}
              </figcaption>
              <blockquote>{reading.idea.text}</blockquote>
            </figure>
          )}
        </div>
      )}

      {auto.length > 0 && (
        <p className={styles.autoNote}>
          <IconLink width={14} height={14} />
          {auto.length} more tick themselves when you tick{" "}
          {auto.length === 1 ? "its block" : "their blocks"} in the timetable:{" "}
          {auto.map((h) => h.linked).join(", ")}.
        </p>
      )}

      {weekly.length > 0 && (
        <details className={styles.weekBox}>
          <summary>
            <span>This week&apos;s habits</span>
            <span className="num">
              {weekly.filter((h) => h.weekCount >= h.target).length} of{" "}
              {weekly.length} reached
            </span>
          </summary>
          <ul className={styles.weekly}>
            {weekly.map((h) => (
              <li
                key={h.id}
                data-reached={h.weekCount >= h.target || undefined}
              >
                <div className={styles.hText}>
                  <span className={styles.hTitle}>{h.title}</span>
                  {h.auto === "challenge" && people && (
                    <Link href="/people#confidence" className={styles.miniLink}>
                      {people.challenge.title}
                    </Link>
                  )}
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
        </details>
      )}
    </section>
  );
}

function HabitRow({
  h,
  onToggle,
  isToday,
  areaName,
  focus,
  children,
}: {
  h: HabitToday;
  onToggle: () => void;
  isToday: boolean;
  areaName?: string;
  focus?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className={styles.habit} data-done={h.done || undefined}>
      <div className={styles.hText}>
        <span className={styles.hTitle}>{h.title}</span>
        {areaName && (
          <small className={styles.areaName}>
            {areaName}
            {focus && <span className={styles.focusTag}>Focus</span>}
          </small>
        )}
        {(h.linked || (!h.done && h.missed > 0) || children) && (
          <span className={styles.meta}>
            {!h.done && h.missed === 2 && (
              <span className={styles.missed2}>
                Missed twice: get back on it
              </span>
            )}
            {!h.done && h.missed === 1 && (
              <span className={styles.missed1}>
                Missed last time: don&apos;t miss twice
              </span>
            )}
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

export function JournalCard({
  day,
  isToday,
  journal,
}: {
  day: string;
  isToday: boolean;
  journal: Journal;
}) {
  const [editing, setEditing] = useState(!journal);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <section
      id="journal"
      className={`card ${styles.journal}`}
      aria-labelledby="journal-title"
    >
      <div className={styles.head}>
        <h2 id="journal-title">{isToday ? "Tonight's journal" : "Journal"}</h2>
        {journal && !editing && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setEditing(true)}
          >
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
            const input = {
              wentWell: String(f.get("wentWell")),
              improve: String(f.get("improve")),
              topTask: String(f.get("topTask")),
            };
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
            <textarea
              className="input"
              name="wentWell"
              rows={2}
              maxLength={500}
              defaultValue={journal?.wentWell}
            />
          </label>
          <label className="field">
            What to improve
            <textarea
              className="input"
              name="improve"
              rows={2}
              maxLength={500}
              defaultValue={journal?.improve}
            />
          </label>
          <label className="field">
            {isToday ? "Tomorrow's top task" : "Next day's top task"}
            <input
              className="input"
              name="topTask"
              maxLength={200}
              defaultValue={journal?.topTask}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className={styles.jActions}>
            {journal && (
              <button
                type="button"
                className="btn"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending}
            >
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
