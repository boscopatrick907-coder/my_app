"use client";

import { useState } from "react";
import {
  addNote,
  endPractice,
  logPage,
  setPracticeDone,
} from "@/app/mind-actions";
import { addDays, formatDay } from "@/lib/dates";
import { PAGES_PER_NIGHT } from "@/lib/mind";
import { useSubmit } from "@/lib/use-submit";
import styles from "./mind.module.css";

/** "I'm on page N": the one thing to do after reading. */
export function PageForm({
  bookId,
  page,
  pages,
  day,
  compact,
}: {
  bookId: string;
  page: number;
  pages: number | null;
  day?: string;
  compact?: boolean;
}) {
  const [key, setKey] = useState(0);
  const save = useSubmit(() => setKey((k) => k + 1));
  const aim = pages
    ? Math.min(pages, page + PAGES_PER_NIGHT)
    : page + PAGES_PER_NIGHT;
  return (
    <form
      key={key}
      className={compact ? styles.pageFormCompact : styles.pageForm}
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(
          new FormData(e.currentTarget).get("page") ?? "",
        ).trim();
        if (!v) return save.setError("Write the page you reached.");
        save.submit(() => logPage(bookId, Number(v), day));
      }}
    >
      <label
        className={compact ? "sr-only" : "field"}
        htmlFor={`page-${bookId}-${compact ? "c" : "f"}`}
      >
        I&apos;m on page
      </label>
      <input
        id={`page-${bookId}-${compact ? "c" : "f"}`}
        className="input"
        name="page"
        inputMode="numeric"
        pattern="[0-9]*"
        placeholder={compact ? `I'm on page… (aim: ${aim})` : String(aim)}
        aria-describedby={compact ? undefined : `aim-${bookId}`}
        autoComplete="off"
      />
      <button
        type="submit"
        className="btn btn-primary btn-sm"
        disabled={save.pending}
      >
        {save.pending ? "Saving…" : "Save"}
      </button>
      {!compact && (
        <small id={`aim-${bookId}`} className={styles.aim}>
          Tonight&apos;s aim: page {aim}
        </small>
      )}
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
    </form>
  );
}

export const NOTE_KINDS = [
  { id: "idea", label: "Idea", hint: "An idea in your own words" },
  { id: "quote", label: "Quote", hint: "Their exact words" },
  {
    id: "practice",
    label: "Practice",
    hint: "Something to do differently, starting tomorrow",
  },
] as const;

export function NoteForm({
  bookId,
  page,
  onDone,
}: {
  bookId: string;
  page?: number;
  onDone?: () => void;
}) {
  const [kind, setKind] = useState<"idea" | "quote" | "practice">("idea");
  const [key, setKey] = useState(0);
  const save = useSubmit(() => {
    setKey((k) => k + 1);
    onDone?.();
  });
  const hint = NOTE_KINDS.find((k) => k.id === kind)!.hint;
  return (
    <form
      key={key}
      className={styles.noteForm}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const p = String(f.get("page") ?? "").trim();
        save.submit(() =>
          addNote(bookId, {
            kind,
            text: String(f.get("text") ?? ""),
            page: p ? Number(p) : null,
          }),
        );
      }}
    >
      <div className={styles.seg} role="radiogroup" aria-label="Kind of note">
        {NOTE_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor={`note-${bookId}`}>
        {hint}
      </label>
      <textarea
        id={`note-${bookId}`}
        className="input"
        name="text"
        rows={2}
        maxLength={500}
        placeholder={hint}
        required
      />
      <div className={styles.noteRow}>
        <label className={styles.pageField}>
          <span>Page</span>
          <input
            className="input"
            name="page"
            inputMode="numeric"
            pattern="[0-9]*"
            defaultValue={page || ""}
            autoComplete="off"
          />
        </label>
        <button type="submit" className="btn btn-sm" disabled={save.pending}>
          {save.pending
            ? "Saving…"
            : kind === "practice"
              ? "Start practising"
              : "Save the note"}
        </button>
      </div>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
    </form>
  );
}

/** A practice from a book: tick the days you did it. */
export function PracticeCard({
  id,
  text,
  bookTitle,
  today,
  days,
  showEnd = true,
}: {
  id: string;
  text: string;
  bookTitle: string;
  today: string;
  /** Days done in the last week. */
  days: string[];
  showEnd?: boolean;
}) {
  const act = useSubmit();
  const doneToday = days.includes(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <div className={styles.practice}>
      <div className={styles.practiceText}>
        <small>Practise, from {bookTitle}</small>
        <b>{text}</b>
        <span
          className={styles.dots}
          aria-label={`Done ${days.filter((d) => week.includes(d)).length} of the last 7 days`}
        >
          {week.map((d) => (
            <i
              key={d}
              data-on={days.includes(d) || undefined}
              title={formatDay(d, { weekday: "short", day: "numeric" })}
            />
          ))}
        </span>
      </div>
      <div className={styles.practiceActions}>
        <button
          type="button"
          className={`btn btn-sm ${doneToday ? "" : "btn-primary"}`}
          aria-pressed={doneToday}
          disabled={act.pending}
          onClick={() =>
            act.submit(() => setPracticeDone(id, today, !doneToday))
          }
        >
          {doneToday ? "Done today" : "I did it today"}
        </button>
        {showEnd && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={act.pending}
            onClick={() => {
              if (
                confirm(
                  "Stop showing this practice? Do it when it's a habit now, or when it didn't fit.",
                )
              )
                act.submit(() => endPractice(id));
            }}
          >
            It&apos;s a habit now
          </button>
        )}
      </div>
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </div>
  );
}

export function Progress({
  page,
  pages,
  label,
}: {
  page: number;
  pages: number | null;
  label: string;
}) {
  const pct = pages ? Math.min(100, Math.round((page / pages) * 100)) : 0;
  return (
    <span
      className={styles.bar}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={pages ?? 0}
      aria-valuenow={page}
    >
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}
