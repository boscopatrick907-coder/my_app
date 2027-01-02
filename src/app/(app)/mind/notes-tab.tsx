"use client";

import { useMemo, useState } from "react";
import { pickForDay } from "@/lib/mind";
import { NoteRow } from "./library-tab";
import styles from "./mind.module.css";
import { PracticeCard } from "./parts";
import type { BookView, NoteView } from "./types";

export function NotesTab({
  books,
  notes,
  today,
  checks,
}: {
  books: BookView[];
  notes: NoteView[];
  today: string;
  checks: { noteId: string; day: string }[];
}) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const title = (id: string) => books.find((b) => b.id === id)?.title ?? "";
  const idea = pickForDay(
    notes.filter((n) => n.kind !== "practice" && n.day < today),
    today,
  );
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return notes.filter(
      (n) =>
        (kind === "all" || n.kind === kind) &&
        (!needle ||
          `${n.text} ${title(n.bookId)}`.toLowerCase().includes(needle)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, q, kind]);
  const practising = notes.filter((n) => n.kind === "practice" && !n.endedOn);

  return (
    <div className={styles.tab}>
      {idea && (
        <figure className={styles.idea}>
          <figcaption>To reread today</figcaption>
          <blockquote>{idea.text}</blockquote>
          <small>{title(idea.bookId)}</small>
        </figure>
      )}
      {practising.length > 0 && (
        <section className={styles.section} aria-labelledby="np-title">
          <h2 id="np-title">Practising now</h2>
          {practising.map((n) => (
            <PracticeCard
              key={n.id}
              id={n.id}
              text={n.text}
              bookTitle={title(n.bookId)}
              today={today}
              days={checks.filter((c) => c.noteId === n.id).map((c) => c.day)}
            />
          ))}
        </section>
      )}
      <section className={styles.section} aria-labelledby="all-notes-title">
        <div className={styles.sectionHead}>
          <h2 id="all-notes-title">All notes</h2>
          <span className="num">{shown.length}</span>
        </div>
        <div className={styles.filters}>
          <label className="sr-only" htmlFor="note-q">
            Search notes
          </label>
          <input
            id="note-q"
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search notes"
            autoComplete="off"
          />
          <label className="sr-only" htmlFor="note-kind">
            Kind
          </label>
          <select
            id="note-kind"
            className="input"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="all">All</option>
            <option value="idea">Ideas</option>
            <option value="quote">Quotes</option>
            <option value="practice">Practices</option>
          </select>
        </div>
        {shown.length ? (
          <ul className={styles.bookNotes}>
            {shown.map((n) => (
              <NoteRow
                key={n.id}
                n={n}
                today={today}
                bookTitle={title(n.bookId)}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            {notes.length
              ? "Nothing matches."
              : "No notes yet. After tonight's pages, write one idea in your own words: that's what you'll remember in a year."}
          </p>
        )}
      </section>
    </div>
  );
}
