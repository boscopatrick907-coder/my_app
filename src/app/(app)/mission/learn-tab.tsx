"use client";

import { useState } from "react";
import {
  deleteCourse,
  moveCourse,
  saveCourse,
  saveLearnLine,
  stepCourse,
} from "@/app/mission-actions";
import { IconExternal, IconMinus, IconPlus } from "@/components/icons";
import {
  DAY_NAMES,
  describeDays,
  formatDay,
  formatMonth,
  formatTime,
  weekdayIndex,
} from "@/lib/dates";
import { pace, singular } from "@/lib/mission";
import { useSubmit } from "@/lib/use-submit";
import styles from "./mission.module.css";
import type { Block, Course, Line, Project } from "./types";

const monthSpan = (c: Course) =>
  c.startMonth === c.endMonth
    ? formatMonth(c.startMonth, { month: "short" })
    : `${formatMonth(c.startMonth, { month: "short" })}–${formatMonth(c.endMonth, { month: "short", year: "numeric" })}`;

const PACE_LABEL = {
  done: "Finished",
  "not started": "Starts later",
  "on track": "On track",
  behind: "Behind",
} as const;

export function LearnTab(props: {
  today: string;
  weekDays: string[];
  blocks: Block[];
  courses: Course[];
  projects: Project[];
  lines: Line[];
}) {
  return (
    <div className={styles.tab}>
      <Timetable
        blocks={props.blocks}
        courses={props.courses}
        projects={props.projects}
      />
      <Path today={props.today} blocks={props.blocks} courses={props.courses} />
      <LearnLog
        today={props.today}
        weekDays={props.weekDays}
        lines={props.lines}
        projects={props.projects}
      />
    </div>
  );
}

/* ---------- where it sits in the timetable ---------- */

function Timetable({
  blocks,
  courses,
  projects,
}: {
  blocks: Block[];
  courses: Course[];
  projects: Project[];
}) {
  const active = projects.find((p) => p.status === "active");
  const rows = blocks
    .map((b) => {
      const mine = courses.filter(
        (c) => c.blockId === b.id && c.done < c.total,
      );
      if (!mine.length) return null;
      const masks = [...new Set(mine.map((c) => c.days))];
      return {
        block: b,
        groups: masks.map((m) => {
          const list = mine.filter((c) => c.days === m);
          return { days: m, now: list[0], then: list.slice(1) };
        }),
      };
    })
    .filter((r) => r !== null);
  const build = blocks.find((b) => b.title === "AI project");
  const saturday = blocks.find((b) => b.title === "Saturday morning");
  return (
    <section className={styles.section} aria-labelledby="slots-title">
      <h2 id="slots-title">In your timetable</h2>
      <p className={styles.note}>
        Each block takes the next unfinished item of the path, so a new course
        starts by itself when one ends.
      </p>
      <ul className={styles.slots}>
        {rows.map(({ block, groups }) => (
          <li key={block.id}>
            <span className={`${styles.slotTime} num`}>
              {formatTime(block.startMin)}
              <small>{block.title}</small>
            </span>
            <ul>
              {groups.map((g) => (
                <li key={g.days}>
                  <b className={styles.slotDays}>{describeDays(g.days)}</b>
                  <span>
                    {g.now.title}
                    {g.then.length > 0 && (
                      <small>
                        {" "}
                        Then {g.then[0].title}
                        {g.then.length > 1
                          ? ` and ${g.then.length - 1} more`
                          : ""}
                        .
                      </small>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
        {build && (
          <li>
            <span className={`${styles.slotTime} num`}>
              {formatTime(build.startMin)}
              <small>{build.title}</small>
            </span>
            <ul>
              <li>
                <b className={styles.slotDays}>{describeDays(build.days)}</b>
                <span>
                  Build {active ? active.name : "a real project"}
                  {active?.next && <small> Next: {active.next}.</small>}
                </span>
              </li>
            </ul>
          </li>
        )}
        {saturday && (
          <li>
            <span className={`${styles.slotTime} num`}>
              {formatTime(saturday.startMin)}
              <small>{saturday.title}</small>
            </span>
            <ul>
              <li>
                <b className={styles.slotDays}>Sat</b>
                <span>A longer build session, or client work</span>
              </li>
            </ul>
          </li>
        )}
      </ul>
    </section>
  );
}

/* ---------- the learning path ---------- */

function Path({
  today,
  blocks,
  courses,
}: {
  today: string;
  blocks: Block[];
  courses: Course[];
}) {
  const [adding, setAdding] = useState(false);
  return (
    <section className={styles.section} aria-labelledby="path-title">
      <div className={styles.sectionHead}>
        <h2 id="path-title">Learning path</h2>
        <span className="num">
          {courses.filter((c) => c.done >= c.total).length} of {courses.length}{" "}
          finished
        </span>
      </div>
      <ol className={styles.path}>
        {courses.map((c, i) => (
          <CourseCard
            key={c.id}
            c={c}
            today={today}
            blocks={blocks}
            first={i === 0}
            last={i === courses.length - 1}
          />
        ))}
      </ol>
      {adding ? (
        <CourseForm
          blocks={blocks}
          today={today}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add a course or book
        </button>
      )}
    </section>
  );
}

function CourseCard({
  c,
  today,
  blocks,
  first,
  last,
}: {
  c: Course;
  today: string;
  blocks: Block[];
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const act = useSubmit();
  const p = pace(c, today);
  const block = blocks.find((b) => b.id === c.blockId);
  const share = Math.round((c.done / c.total) * 100);
  if (editing)
    return (
      <CourseForm
        c={c}
        blocks={blocks}
        today={today}
        first={first}
        last={last}
        onDone={() => setEditing(false)}
      />
    );
  return (
    <li className={styles.course} data-pace={p}>
      <div className={styles.courseTop}>
        <div className={styles.courseText}>
          <b>
            {c.url ? (
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.title}
                <IconExternal width={14} height={14} />
              </a>
            ) : (
              c.title
            )}
          </b>
          <small>
            {c.provider}
            {c.provider && " · "}
            {block
              ? `${block.title} ${formatTime(block.startMin)}, ${describeDays(c.days)}`
              : "Not in the timetable"}
            {" · "}
            {monthSpan(c)}
          </small>
        </div>
        <span className={styles.paceTag}>{PACE_LABEL[p]}</span>
      </div>
      <div className={styles.progressRow}>
        <div
          className={styles.bar}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={c.total}
          aria-valuenow={c.done}
          aria-label={`${c.title}: ${c.done} of ${c.total} ${c.unit}`}
        >
          <i style={{ width: `${share}%` }} />
        </div>
        <span className="num">
          {c.done} of {c.total} {c.unit}
        </span>
      </div>
      <div className={styles.courseActions}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={act.pending || c.done >= c.total}
          onClick={() => act.submit(() => stepCourse(c.id, 1))}
        >
          <IconPlus /> Finished a {singular(c.unit)}
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Take back one ${singular(c.unit)}`}
          disabled={act.pending || c.done === 0}
          onClick={() => act.submit(() => stepCourse(c.id, -1))}
        >
          <IconMinus />
        </button>
        <span className={styles.spacer} />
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
    </li>
  );
}

function CourseForm({
  c,
  blocks,
  today,
  first,
  last,
  onDone,
}: {
  c?: Course;
  blocks: Block[];
  today: string;
  first?: boolean;
  last?: boolean;
  onDone: () => void;
}) {
  const month = today.slice(0, 7);
  const learnAi = blocks.find((b) => b.title === "Learn AI");
  const [days, setDays] = useState(c?.days ?? 0b0011111);
  const [blockId, setBlockId] = useState<string>(
    c ? (c.blockId ?? "") : (learnAi?.id ?? ""),
  );
  const save = useSubmit(onDone);
  const del = useSubmit();
  return (
    <form
      className={`${styles.form} ${styles.course}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        save.submit(() =>
          saveCourse(c?.id ?? null, {
            title: s("title"),
            provider: s("provider"),
            kind: s("kind") === "book" ? "book" : "course",
            url: s("url"),
            unit: s("unit"),
            total: Number(s("total")),
            done: Number(s("done") || 0),
            blockId: blockId || null,
            days,
            startMonth: s("startMonth"),
            endMonth: s("endMonth"),
          }),
        );
      }}
    >
      <h3>{c ? "Edit" : "Add to the path"}</h3>
      <label className="field">
        Title
        <input
          className="input"
          name="title"
          required
          maxLength={160}
          defaultValue={c?.title}
          placeholder="Deep Learning Specialization"
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          Who and where
          <input
            className="input"
            name="provider"
            maxLength={120}
            defaultValue={c?.provider}
            placeholder="DeepLearning.AI, Coursera"
          />
        </label>
        <label className="field">
          Type
          <select
            className="input"
            name="kind"
            defaultValue={c?.kind ?? "course"}
          >
            <option value="course">Course</option>
            <option value="book">Book</option>
          </select>
        </label>
      </div>
      <label className="field">
        Link
        <input
          className="input"
          name="url"
          type="url"
          maxLength={500}
          defaultValue={c?.url}
          placeholder="https://"
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          Parts
          <input
            className="input"
            name="total"
            type="number"
            min={1}
            max={500}
            required
            defaultValue={c?.total ?? 10}
          />
        </label>
        <label className="field">
          Called
          <input
            className="input"
            name="unit"
            required
            maxLength={30}
            defaultValue={c?.unit ?? "modules"}
            placeholder="modules"
          />
        </label>
        <label className="field">
          Done
          <input
            className="input"
            name="done"
            type="number"
            min={0}
            max={500}
            defaultValue={c?.done ?? 0}
          />
        </label>
      </div>
      <label className="field">
        Timetable block
        <select
          className="input"
          value={blockId}
          onChange={(e) => setBlockId(e.target.value)}
        >
          <option value="">Not in the timetable</option>
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {formatTime(b.startMin)} {b.title} ({describeDays(b.days)})
            </option>
          ))}
        </select>
      </label>
      {blockId && (
        <fieldset className={styles.daysField}>
          <legend>On these days</legend>
          <div className={styles.days}>
            {DAY_NAMES.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={(days & (1 << i)) !== 0}
                onClick={() => setDays(days ^ (1 << i))}
              >
                {d}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className={styles.formRow}>
        <label className="field">
          From
          <input
            className="input"
            name="startMonth"
            type="month"
            required
            defaultValue={c?.startMonth ?? month}
          />
        </label>
        <label className="field">
          Finish by
          <input
            className="input"
            name="endMonth"
            type="month"
            required
            defaultValue={c?.endMonth ?? month}
          />
        </label>
      </div>
      {c && (
        <div className={styles.formActions}>
          <span className={styles.note}>Order in the path</span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={first || del.pending}
            onClick={() => del.submit(() => moveCourse(c.id, -1))}
          >
            Move earlier
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={last || del.pending}
            onClick={() => del.submit(() => moveCourse(c.id, 1))}
          >
            Move later
          </button>
        </div>
      )}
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
          {save.pending ? "Saving…" : c ? "Save" : "Add to the path"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          Cancel
        </button>
        {c && (
          <button
            type="button"
            className="btn btn-ghost btn-danger"
            disabled={del.pending}
            onClick={() => {
              if (confirm(`Remove ${c.title} from the path?`))
                del.submit(() => deleteCourse(c.id));
            }}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

/* ---------- what I learned today ---------- */

function LearnLog({
  today,
  weekDays,
  lines,
  projects,
}: {
  today: string;
  weekDays: string[];
  lines: Line[];
  projects: Project[];
}) {
  const todays = lines.find((l) => l.day === today)?.line ?? "";
  const week = lines.filter((l) => weekDays.includes(l.day));
  const active = projects.find((p) => p.status === "active");
  const draft = [
    "This week I learned:",
    ...week.map((l) => `- ${l.line}`),
    "",
    active
      ? `What I'm building: ${active.name}${active.next ? `. Next: ${active.next}.` : "."}`
      : "What I'm building next:",
    "",
    "#AI #Python #BuildInPublic",
  ].join("\n");
  const isSunday = weekdayIndex(today) === 6;
  return (
    <section className={styles.section} aria-labelledby="log-title">
      <div className={styles.sectionHead}>
        <h2 id="log-title">What I learned</h2>
        <span className="num">{week.length} of 7 days this week</span>
      </div>
      <LineForm day={today} value={todays} />
      {lines.length > 0 && (
        <ul className={styles.log}>
          {[...lines].reverse().map((l) => (
            <li key={l.day}>
              <small className="num">
                {formatDay(l.day, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </small>
              <span>{l.line}</span>
            </li>
          ))}
        </ul>
      )}
      <details className={styles.draft} open={isSunday && week.length > 0}>
        <summary>Turn this week into a post</summary>
        {week.length ? (
          <DraftPost text={draft} />
        ) : (
          <p className={styles.note}>
            Write a line a day and your post writes itself on Sunday.
          </p>
        )}
      </details>
    </section>
  );
}

export function LineForm({ day, value }: { day: string; value: string }) {
  const [text, setText] = useState(value);
  const save = useSubmit();
  const changed = text.trim() !== value;
  return (
    <form
      className={styles.lineForm}
      onSubmit={(e) => {
        e.preventDefault();
        save.submit(() => saveLearnLine(day, text));
      }}
    >
      <label className="sr-only" htmlFor={`line-${day}`}>
        What I learned today
      </label>
      <input
        id={`line-${day}`}
        className="input"
        value={text}
        maxLength={280}
        onChange={(e) => setText(e.target.value)}
        placeholder="Today I learned that…"
        autoComplete="off"
      />
      <button
        type="submit"
        className="btn btn-primary"
        disabled={save.pending || !changed}
      >
        {save.pending ? "Saving…" : value ? "Update" : "Save"}
      </button>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
    </form>
  );
}

function DraftPost({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.draftBody}>
      <textarea
        id="draft-post"
        className="input"
        rows={Math.min(14, text.split("\n").length + 1)}
        defaultValue={text}
        key={text}
      />
      <button
        type="button"
        className="btn btn-sm"
        onClick={async () => {
          const el = document.getElementById(
            "draft-post",
          ) as HTMLTextAreaElement;
          try {
            await navigator.clipboard.writeText(el.value);
          } catch {
            el.select();
            document.execCommand("copy");
          }
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy the post"}
      </button>
    </div>
  );
}
