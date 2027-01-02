"use client";

import { useState } from "react";
import {
  deleteChallenge,
  logChallenge,
  metSomeone,
  restartLadder,
} from "@/app/people-actions";
import { IconX } from "@/components/icons";
import { addDays, formatDay, weekStart } from "@/lib/dates";
import {
  CHALLENGES,
  FEELS,
  LADDER_WEEKS,
  challengeFor,
  ladderWeek,
  type Challenge,
} from "@/lib/people";
import { useSubmit } from "@/lib/use-submit";
import styles from "./people.module.css";
import type { ChallengeView, ContactView } from "./types";

const short = (d: string) =>
  formatDay(d, { weekday: "short", day: "numeric", month: "short" });

export function ConfidenceTab({
  today,
  start,
  challenges,
  contacts,
}: {
  today: string;
  start: string | null;
  challenges: ChallengeView[];
  contacts: ContactView[];
}) {
  const week = ladderWeek(start, today);
  const c = challengeFor(Math.max(1, week));
  const mon = weekStart(today);
  const doneThisWeek =
    challenges.find((x) => x.day >= mon && x.challenge === c.id) ?? null;
  const doneIds = new Set(challenges.map((x) => x.challenge));
  const newPeople = contacts.filter((x) => x.kind === "new");
  const newMonth = newPeople.filter((x) => x.day >= addDays(today, -29)).length;
  const newToday = newPeople.filter((x) => x.day === today);

  return (
    <div className={styles.tab}>
      <section className={styles.band} aria-labelledby="ch-title">
        <small>
          {week === 0 && start
            ? `The ladder starts ${formatDay(start, { weekday: "long", day: "numeric", month: "long" })}. You can start this one now.`
            : week > LADDER_WEEKS
              ? "12 weeks done: pick any challenge again, at a harder level"
              : `Week ${week} of ${LADDER_WEEKS} · this week's challenge`}
        </small>
        <h2 id="ch-title">{c.title}</h2>
        <p className={styles.goal}>{c.goal}</p>
        <dl className={styles.howWhy}>
          <div>
            <dt>How</dt>
            <dd>{c.how}</dd>
          </div>
          <div>
            <dt>Why</dt>
            <dd>{c.why}</dd>
          </div>
        </dl>
        {doneThisWeek ? (
          <DoneBox log={doneThisWeek} c={c} />
        ) : (
          <ChallengeForm c={c} />
        )}
      </section>

      <section className={styles.section} aria-labelledby="new-title">
        <div className={styles.sectionHead}>
          <h2 id="new-title">Someone new today</h2>
          <span className="num">{newMonth} in the last 30 days</span>
        </div>
        <p className={styles.note}>
          Your daily minimum: one real conversation with someone you don&apos;t
          know well. Log it here and it ticks itself on Today.
        </p>
        {newToday.length > 0 && (
          <p className={styles.doneLine}>
            Done today:{" "}
            {newToday.map((x) => x.note || "a conversation").join(", ")}
          </p>
        )}
        <MetForm />
      </section>

      <dl className={styles.kpis}>
        <div>
          <dt>Challenges done</dt>
          <dd className="num">
            {doneIds.size}
            <small>of {LADDER_WEEKS}</small>
          </dd>
        </div>
        <div>
          <dt>New conversations</dt>
          <dd className="num">
            {newPeople.length}
            <small>in 90 days</small>
          </dd>
        </div>
      </dl>

      <details className={styles.more}>
        <summary>The 12 weeks</summary>
        <ol className={styles.ladder}>
          {CHALLENGES.map((x) => (
            <li
              key={x.id}
              data-now={x.week === week || undefined}
              data-done={doneIds.has(x.id) || undefined}
            >
              <span className="num">Week {x.week}</span>
              <span>
                <b>{x.title}</b>
                <small>{x.goal}</small>
              </span>
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          Too hard this week? Do a smaller version and repeat the week: restart
          below.
        </p>
        <Restart />
      </details>

      {challenges.length > 0 && (
        <section className={styles.section} aria-labelledby="hist-title">
          <h2 id="hist-title">How it went</h2>
          <ul className={styles.log}>
            {challenges.slice(0, 20).map((x) => (
              <HistoryRow key={x.id} x={x} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ChallengeForm({ c }: { c: Challenge }) {
  const [feel, setFeel] = useState("ok");
  const save = useSubmit();
  return (
    <form
      className={styles.bandForm}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save.submit(() =>
          logChallenge({
            challenge: c.id,
            note: String(f.get("note") ?? ""),
            feel: feel as "easy" | "ok" | "hard",
          }),
        );
      }}
    >
      <label className="field">
        Done? How did it go?
        <textarea
          className="input"
          name="note"
          rows={2}
          maxLength={1000}
          placeholder="Who, what happened, what you'd do differently"
        />
      </label>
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
        {save.pending ? "Saving…" : "I did it"}
      </button>
    </form>
  );
}

function DoneBox({ log, c }: { log: ChallengeView; c: Challenge }) {
  const [again, setAgain] = useState(false);
  if (again) return <ChallengeForm c={c} />;
  return (
    <div className={styles.doneBox}>
      <b>Done this week</b>
      {log.note && <span>{log.note}</span>}
      {log.feel === "easy" && (
        <small>
          Easy: next week&apos;s is harder. Do this one again at a bigger level
          too.
        </small>
      )}
      {log.feel === "hard" && (
        <small>
          Hard is good: that&apos;s where confidence grows. Do it once more
          before Sunday.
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

function MetForm() {
  const [k, setK] = useState(0);
  const save = useSubmit(() => setK((x) => x + 1));
  return (
    <form
      key={k}
      className={`card ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save.submit(() =>
          metSomeone({
            name: String(f.get("name") ?? ""),
            note: String(f.get("note") ?? ""),
            keep: f.get("keep") === "on",
          }),
        );
      }}
    >
      <div className={styles.formRow}>
        <label className="field">
          Who
          <input
            className="input"
            name="name"
            maxLength={80}
            autoComplete="off"
            placeholder="Name, or who they are"
          />
        </label>
        <label className="field">
          What you talked about
          <input
            className="input"
            name="note"
            maxLength={500}
            autoComplete="off"
          />
        </label>
      </div>
      <label className={styles.check}>
        <input type="checkbox" name="keep" defaultChecked /> Remember them (adds
        them to New people)
      </label>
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
          Save
        </button>
      </div>
    </form>
  );
}

function HistoryRow({ x }: { x: ChallengeView }) {
  const del = useSubmit();
  const c = CHALLENGES.find((y) => y.id === x.challenge);
  return (
    <li>
      <span>
        <b>
          {short(x.day)}: {c?.title ?? x.challenge}
        </b>
        <small>
          {[FEELS.find((f) => f.id === x.feel)?.label, x.note]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Delete ${c?.title ?? "this challenge"}`}
        disabled={del.pending}
        onClick={() => {
          if (confirm("Delete this entry?"))
            del.submit(() => deleteChallenge(x.id));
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
              "Start the 12 weeks again from this Monday? What you logged stays.",
            )
          )
            act.submit(() => restartLadder("this"));
        }}
      >
        Restart from this Monday
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={act.pending}
        onClick={() => {
          if (
            confirm(
              "Start the 12 weeks again next Monday? What you logged stays.",
            )
          )
            act.submit(() => restartLadder("next"));
        }}
      >
        Restart next Monday
      </button>
    </div>
  );
}
