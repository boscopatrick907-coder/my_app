"use client";

import { useState } from "react";
import {
  addApplication,
  deleteApplication,
  markFollowedUp,
  setApplicationStatus,
  type ApplicationStatus,
} from "@/app/mission-actions";
import { IconExternal, IconX } from "@/components/icons";
import { addDays, formatDay } from "@/lib/dates";
import { APPLICATION_GOAL, APPLICATIONS_PER_WEEK } from "@/lib/plan";
import { useSubmit } from "@/lib/use-submit";
import styles from "./mission.module.css";
import type { App } from "./types";

const STATUSES: { id: ApplicationStatus; label: string }[] = [
  { id: "applied", label: "Applied" },
  { id: "replied", label: "Replied" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "no", label: "No" },
];

const WHERE = [
  {
    name: "Google Summer of Code",
    url: "https://summerofcode.withgoogle.com",
    note: "Paid, remote open source. Proposals usually in March and April.",
  },
  {
    name: "Outreachy",
    url: "https://www.outreachy.org",
    note: "Paid, remote internships. First applications usually open in January or February.",
  },
  {
    name: "MLH Fellowship",
    url: "https://fellowship.mlh.io",
    note: "Remote programme with a stipend, several batches a year.",
  },
  {
    name: "Wellfound",
    url: "https://wellfound.com",
    note: "Startup jobs: search “intern” and “remote”.",
  },
  {
    name: "Himalayas",
    url: "https://himalayas.app",
    note: "Remote jobs and internships.",
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/jobs",
    note: "Search “AI intern remote” and message the founder too.",
  },
];

export function ApplyTab({
  today,
  week,
  apps,
}: {
  today: string;
  week: string;
  apps: App[];
}) {
  const thisWeek = apps.filter((a) => a.appliedOn >= week).length;
  const answered = apps.filter((a) => a.status !== "applied").length;
  const interviews = apps.filter(
    (a) => a.status === "interview" || a.status === "offer",
  ).length;
  const offers = apps.filter((a) => a.status === "offer").length;
  const due = apps.filter(
    (a) =>
      a.status === "applied" &&
      !a.followedUpOn &&
      a.appliedOn <= addDays(today, -7),
  );
  return (
    <div className={styles.tab}>
      <dl className={styles.kpis}>
        <div>
          <dt>Sent</dt>
          <dd className="num">
            {apps.length}
            <small>of {APPLICATION_GOAL}</small>
          </dd>
        </div>
        <div>
          <dt>This week</dt>
          <dd className="num">
            {thisWeek}
            <small data-ok={thisWeek >= APPLICATIONS_PER_WEEK || undefined}>
              of {APPLICATIONS_PER_WEEK}
            </small>
          </dd>
        </div>
        <div>
          <dt>Answers</dt>
          <dd className="num">
            {answered}
            <small>
              {apps.length
                ? `${Math.round((answered / apps.length) * 100)}%`
                : "–"}
            </small>
          </dd>
        </div>
        <div>
          <dt>Interviews</dt>
          <dd className="num">
            {interviews}
            <small>
              {offers} offer{offers === 1 ? "" : "s"}
            </small>
          </dd>
        </div>
      </dl>
      {apps.length >= 15 && answered === 0 && (
        <p className={styles.warn}>
          15 or more sent and no answer yet: improve the CV and the projects
          before sending more.
        </p>
      )}

      <AddApplication today={today} />

      {due.length > 0 && (
        <section className={styles.section} aria-labelledby="due-title">
          <h2 id="due-title">Follow up today</h2>
          <p className={styles.note}>
            No answer after 7 days: send one short, polite follow-up.
          </p>
          <ul className={styles.apps}>
            {due.map((a) => (
              <AppRow key={a.id} a={a} today={today} />
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section} aria-labelledby="apps-title">
        <h2 id="apps-title">All applications</h2>
        {apps.length ? (
          <ul className={styles.apps}>
            {apps.map((a) => (
              <AppRow key={a.id} a={a} today={today} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            Nothing sent yet. Start with the CV and portfolio, then{" "}
            {APPLICATIONS_PER_WEEK} a week.
          </p>
        )}
      </section>

      <details className={styles.draft}>
        <summary>Where to apply</summary>
        <ul className={styles.where}>
          {WHERE.map((w) => (
            <li key={w.name}>
              <a href={w.url} target="_blank" rel="noreferrer">
                {w.name}
                <IconExternal width={13} height={13} />
              </a>
              <span>{w.note}</span>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          Dates change every year: check each official site.
        </p>
      </details>
    </div>
  );
}

function AddApplication({ today }: { today: string }) {
  const [key, setKey] = useState(0);
  const save = useSubmit(() => setKey((k) => k + 1));
  return (
    <form
      key={key}
      className={`card ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        save.submit(() =>
          addApplication({
            company: s("company"),
            role: s("role"),
            url: s("url"),
            appliedOn: s("appliedOn"),
            note: s("note"),
          }),
        );
      }}
    >
      <h3>Add an application</h3>
      <div className={styles.formRow}>
        <label className="field">
          Company or programme
          <input
            className="input"
            name="company"
            required
            maxLength={100}
            placeholder="Outreachy"
            autoComplete="off"
          />
        </label>
        <label className="field">
          Role
          <input
            className="input"
            name="role"
            maxLength={120}
            placeholder="AI engineering intern"
            autoComplete="off"
          />
        </label>
      </div>
      <div className={styles.formRow}>
        <label className="field">
          Link
          <input
            className="input"
            name="url"
            type="url"
            maxLength={500}
            placeholder="https://"
          />
        </label>
        <label className="field">
          Sent on
          <input
            className="input"
            name="appliedOn"
            type="date"
            required
            defaultValue={today}
            max={today}
          />
        </label>
      </div>
      <label className="field">
        Note
        <input
          className="input"
          name="note"
          maxLength={300}
          placeholder="Who I wrote to, what I sent"
          autoComplete="off"
        />
      </label>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={save.pending}>
        {save.pending ? "Adding…" : "Add the application"}
      </button>
    </form>
  );
}

function AppRow({ a, today }: { a: App; today: string }) {
  const act = useSubmit();
  const followDue =
    a.status === "applied" &&
    !a.followedUpOn &&
    a.appliedOn <= addDays(today, -7);
  return (
    <li className={styles.app} data-status={a.status}>
      <div className={styles.appText}>
        <b>
          {a.url ? (
            <a href={a.url} target="_blank" rel="noreferrer">
              {a.company}
              <IconExternal width={13} height={13} />
            </a>
          ) : (
            a.company
          )}
        </b>
        <small>
          {a.role && `${a.role} · `}
          <span className="num">
            Sent {formatDay(a.appliedOn, { day: "numeric", month: "short" })}
          </span>
          {a.followedUpOn && (
            <span className="num">
              {" "}
              · followed up{" "}
              {formatDay(a.followedUpOn, { day: "numeric", month: "short" })}
            </span>
          )}
        </small>
        {a.note && <small>{a.note}</small>}
        {followDue && (
          <button
            type="button"
            className={styles.miniLink}
            disabled={act.pending}
            onClick={() => act.submit(() => markFollowedUp(a.id, true))}
          >
            I followed up
          </button>
        )}
        {act.error && (
          <span className="error" role="alert">
            {act.error}
          </span>
        )}
      </div>
      <select
        className={`input ${styles.statusSelect}`}
        aria-label={`Status of ${a.company}`}
        value={a.status}
        disabled={act.pending}
        onChange={(e) =>
          act.submit(() =>
            setApplicationStatus(a.id, e.target.value as ApplicationStatus),
          )
        }
      >
        {STATUSES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Delete ${a.company}`}
        disabled={act.pending}
        onClick={() => {
          if (confirm(`Delete the application to ${a.company}?`))
            act.submit(() => deleteApplication(a.id));
        }}
      >
        <IconX />
      </button>
    </li>
  );
}
