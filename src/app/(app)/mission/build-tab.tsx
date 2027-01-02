"use client";

import { useState } from "react";
import {
  deleteProject,
  saveGithubUser,
  saveProject,
  setProjectStage,
  setProjectStatus,
  shipProject,
} from "@/app/mission-actions";
import { IconCheck, IconExternal, IconPlus } from "@/components/icons";
import { addDays, formatDay } from "@/lib/dates";
import { BUILD_STAGES } from "@/lib/plan";
import { useSubmit } from "@/lib/use-submit";
import styles from "./mission.module.css";
import type { Github, Project, Ship } from "./types";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  paused: "Paused",
  done: "Finished",
};

export function BuildTab(props: {
  today: string;
  week: string;
  projects: Project[];
  ships: Ship[];
  github: Github;
}) {
  const [adding, setAdding] = useState(false);
  const order = { active: 0, paused: 1, done: 2 } as Record<string, number>;
  const projects = [...props.projects].sort(
    (a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3),
  );
  const shippedThisWeek = props.ships.filter((s) => s.day >= props.week).length;
  return (
    <div className={styles.tab}>
      <section className={styles.section} aria-labelledby="projects-title">
        <div className={styles.sectionHead}>
          <h2 id="projects-title">Projects</h2>
          <span className="num">
            {shippedThisWeek
              ? `Shipped ${shippedThisWeek}× this week`
              : "Nothing shipped this week yet"}
          </span>
        </div>
        <p className={styles.note}>
          Ship one visible thing every week: a demo, a feature or a short video.
          That is what recruiters and clients look at.
        </p>
        <details className={styles.draft}>
          <summary>How a real project gets built</summary>
          <ol className={styles.method}>
            {BUILD_STAGES.map((s) => (
              <li key={s.name}>
                <b>{s.name}</b>
                <span>{s.means}</span>
              </li>
            ))}
          </ol>
        </details>
        <ul className={styles.projects}>
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              p={p}
              today={props.today}
              ships={props.ships.filter((s) => s.projectId === p.id)}
            />
          ))}
        </ul>
        {adding ? (
          <ProjectForm onDone={() => setAdding(false)} />
        ) : (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            <IconPlus /> Add a project
          </button>
        )}
      </section>

      <GithubCard github={props.github} today={props.today} />
    </div>
  );
}

function ProjectCard({
  p,
  today,
  ships,
}: {
  p: Project;
  today: string;
  ships: Ship[];
}) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const act = useSubmit(() => setNote(""));
  const shippedToday = ships.find((s) => s.day === today);
  if (editing) return <ProjectForm p={p} onDone={() => setEditing(false)} />;
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = addDays(today, -7 * i);
    const start = addDays(end, -6);
    return ships.some((s) => s.day >= start && s.day <= end);
  }).reverse();
  return (
    <li className={`card ${styles.project}`} data-status={p.status}>
      <div className={styles.courseTop}>
        <div className={styles.courseText}>
          <b>
            {p.url ? (
              <a href={p.url} target="_blank" rel="noreferrer">
                {p.name}
                <IconExternal width={14} height={14} />
              </a>
            ) : (
              p.name
            )}
          </b>
          {p.pitch && <small>{p.pitch}</small>}
        </div>
        <select
          className={`input ${styles.statusSelect}`}
          aria-label={`Status of ${p.name}`}
          value={p.status}
          disabled={act.pending}
          onChange={(e) =>
            act.submit(() =>
              setProjectStatus(
                p.id,
                e.target.value as "active" | "paused" | "done",
              ),
            )
          }
        >
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div
        className={styles.stages}
        role="group"
        aria-label={`Stage of ${p.name}`}
      >
        {BUILD_STAGES.map((s, i) => (
          <button
            key={s.name}
            type="button"
            aria-pressed={i === p.stage}
            data-passed={i < p.stage || undefined}
            title={s.means}
            disabled={act.pending}
            onClick={() => act.submit(() => setProjectStage(p.id, i))}
          >
            <i aria-hidden="true" />
            <span>{s.name}</span>
          </button>
        ))}
      </div>

      {p.next && (
        <p className={styles.next}>
          <small>Next milestone</small>
          {p.next}
        </p>
      )}

      {p.status === "active" &&
        (shippedToday ? (
          <div className={styles.shipped}>
            <IconCheck width={16} height={16} />
            <span>
              Shipped today{shippedToday.note ? `: ${shippedToday.note}` : ""}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={act.pending}
              onClick={() => act.submit(() => shipProject(p.id, false))}
            >
              Undo
            </button>
          </div>
        ) : (
          <form
            className={styles.lineForm}
            onSubmit={(e) => {
              e.preventDefault();
              act.submit(() => shipProject(p.id, true, note));
            }}
          >
            <label className="sr-only" htmlFor={`ship-${p.id}`}>
              What did you ship for {p.name}?
            </label>
            <input
              id={`ship-${p.id}`}
              className="input"
              value={note}
              maxLength={160}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What did you ship? A demo, a feature…"
              autoComplete="off"
            />
            <button type="submit" className="btn" disabled={act.pending}>
              Shipped today
            </button>
          </form>
        ))}

      <div className={styles.projectFoot}>
        <span
          className={styles.weeks}
          aria-label={`Shipped in ${weeks.filter(Boolean).length} of the last 8 weeks`}
        >
          {weeks.map((on, i) => (
            <i key={i} data-on={on || undefined} />
          ))}
          <small>last 8 weeks</small>
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
      </div>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
      {ships.length > 0 && (
        <details className={styles.shipLog}>
          <summary>What I shipped ({ships.length})</summary>
          <ul>
            {ships.map((s) => (
              <li key={s.day}>
                <small className="num">
                  {formatDay(s.day, { day: "numeric", month: "short" })}
                </small>
                <span>{s.note || "Shipped"}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function ProjectForm({ p, onDone }: { p?: Project; onDone: () => void }) {
  const save = useSubmit(onDone);
  const del = useSubmit();
  return (
    <form
      className={`card ${styles.form} ${styles.project}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        save.submit(() =>
          saveProject(p?.id ?? null, {
            name: s("name"),
            pitch: s("pitch"),
            next: s("next"),
            url: s("url"),
          }),
        );
      }}
    >
      <h3>{p ? "Edit project" : "New project"}</h3>
      <label className="field">
        Name
        <input
          className="input"
          name="name"
          required
          maxLength={80}
          defaultValue={p?.name}
        />
      </label>
      <label className="field">
        Who it&apos;s for and what it does
        <input
          className="input"
          name="pitch"
          maxLength={240}
          defaultValue={p?.pitch}
          placeholder="Helps driving-school owners…"
        />
      </label>
      <label className="field">
        Next milestone
        <input
          className="input"
          name="next"
          maxLength={160}
          defaultValue={p?.next}
          placeholder="A quiz screen with 50 questions"
        />
      </label>
      <label className="field">
        Link
        <input
          className="input"
          name="url"
          type="url"
          maxLength={500}
          defaultValue={p?.url}
          placeholder="https://"
        />
      </label>
      {(save.error || del.error) && (
        <p className="error" role="alert">
          {save.error || del.error}
        </p>
      )}
      <div className={styles.formActions}>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={save.pending}
        >
          {save.pending ? "Saving…" : p ? "Save" : "Add the project"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Cancel
        </button>
        {p && (
          <button
            type="button"
            className="btn btn-ghost btn-danger"
            disabled={del.pending}
            onClick={() => {
              if (confirm(`Delete ${p.name} and what you shipped for it?`))
                del.submit(() => deleteProject(p.id));
            }}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

function GithubCard({ github, today }: { github: Github; today: string }) {
  const [login, setLogin] = useState(github.login);
  const save = useSubmit();
  const status = !github.login
    ? "Add your username and “Push my work to GitHub” ticks itself on days you push."
    : !github.reachable
      ? "GitHub can't be reached right now, or that username doesn't exist. Tick the habit by hand until it's back."
      : github.lastPush
        ? `Last public push: ${github.lastPush === today ? "today" : formatDay(github.lastPush, { weekday: "long", day: "numeric", month: "short" })}. Pushes can take a few minutes to show.`
        : "No public push in the last 90 days. Only pushes to public repositories count.";
  return (
    <section className={`card ${styles.github}`} aria-labelledby="gh-title">
      <h2 id="gh-title">GitHub</h2>
      <p className={styles.note}>{status}</p>
      <form
        className={styles.lineForm}
        onSubmit={(e) => {
          e.preventDefault();
          save.submit(() => saveGithubUser(login));
        }}
      >
        <label className="sr-only" htmlFor="gh-login">
          GitHub username
        </label>
        <input
          id="gh-login"
          className="input"
          value={login}
          maxLength={60}
          onChange={(e) => setLogin(e.target.value)}
          placeholder="Your GitHub username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button
          type="submit"
          className="btn"
          disabled={save.pending || login.trim() === github.login}
        >
          {save.pending ? "Saving…" : "Save"}
        </button>
        {save.error && (
          <p className="error" role="alert">
            {save.error}
          </p>
        )}
      </form>
    </section>
  );
}
