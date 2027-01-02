"use client";

import { useState } from "react";
import {
  addLibraryBook,
  deleteNote,
  editLibraryBook,
  removeBook,
  setBookBack,
} from "@/app/mind-actions";
import { IconPlus, IconX } from "@/components/icons";
import { formatDay } from "@/lib/dates";
import { SHELVES, shelfLabel } from "@/lib/mind";
import { useSubmit } from "@/lib/use-submit";
import { StartForm } from "./mind-board";
import styles from "./mind.module.css";
import { NoteForm, Progress } from "./parts";
import type { BookView, NoteView } from "./types";

const STATUS: Record<string, string> = {
  todo: "To read",
  reading: "Reading",
  done: "Read",
};

export function LibraryTab({
  books,
  notes,
  today,
}: {
  books: BookView[];
  notes: NoteView[];
  today: string;
}) {
  const all = books.filter((b) => b.kind === "book");
  const [shelf, setShelf] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const counts = new Map<string, number>();
  for (const b of all) counts.set(b.shelf, (counts.get(b.shelf) ?? 0) + 1);
  const shown = all.filter((b) => shelf === "all" || b.shelf === shelf);
  const order = { reading: 0, todo: 1, done: 2 } as Record<string, number>;
  const sorted = [...shown].sort(
    (a, b) => (order[a.status] ?? 1) - (order[b.status] ?? 1),
  );
  return (
    <div className={styles.tab}>
      <div className={styles.shelves} role="radiogroup" aria-label="Shelf">
        <button
          type="button"
          role="radio"
          aria-checked={shelf === "all"}
          onClick={() => setShelf("all")}
        >
          All <span className="num">{all.length}</span>
        </button>
        {SHELVES.filter((s) => counts.get(s.id)).map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={shelf === s.id}
            onClick={() => setShelf(s.id)}
          >
            {s.label} <span className="num">{counts.get(s.id)}</span>
          </button>
        ))}
      </div>

      <ul className={styles.library}>
        {sorted.map((b) => (
          <LibraryRow
            key={b.id}
            b={b}
            notes={notes.filter((n) => n.bookId === b.id)}
            today={today}
            anyReading={all.some((x) => x.status === "reading")}
          />
        ))}
      </ul>

      {adding ? (
        <BookForm
          shelf={shelf === "all" ? "other" : shelf}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <IconPlus /> Add a book
        </button>
      )}
    </div>
  );
}

function LibraryRow({
  b,
  notes,
  today,
  anyReading,
}: {
  b: BookView;
  notes: NoteView[];
  today: string;
  anyReading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "start" | "note">("view");
  const act = useSubmit();
  return (
    <li className={styles.libRow} data-status={b.status}>
      <button
        type="button"
        className={styles.libTop}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.libText}>
          <b>{b.title}</b>
          <small>
            {b.author || "Unknown author"} · {shelfLabel(b.shelf)}
          </small>
        </span>
        <span className={styles.libStatus}>
          {STATUS[b.status] ?? b.status}
          {b.status === "reading" && b.pages
            ? ` · ${Math.round((b.page / b.pages) * 100)}%`
            : ""}
          {notes.length > 0 && (
            <small className="num">{notes.length} notes</small>
          )}
        </span>
      </button>
      {open && (
        <div className={styles.libBody}>
          {b.status === "reading" && (
            <Progress
              page={b.page}
              pages={b.pages}
              label={`Progress in ${b.title}`}
            />
          )}
          {b.note && <p className={styles.note}>{b.note}</p>}
          {b.takeaway && <q className={styles.takeaway}>{b.takeaway}</q>}
          {mode === "edit" ? (
            <BookForm book={b} onDone={() => setMode("view")} />
          ) : mode === "start" ? (
            <StartForm book={b} />
          ) : mode === "note" ? (
            <NoteForm
              bookId={b.id}
              page={b.page}
              onDone={() => setMode("view")}
            />
          ) : (
            <div className={styles.rowActions}>
              {b.status === "todo" && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMode("start")}
                >
                  {anyReading ? "Start instead" : "Start reading"}
                </button>
              )}
              {b.status !== "todo" && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setMode("note")}
                >
                  Write a note
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMode("edit")}
              >
                Edit
              </button>
              {b.status === "done" && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={act.pending}
                  onClick={() => act.submit(() => setBookBack(b.id))}
                >
                  Read it again
                </button>
              )}
            </div>
          )}
          {anyReading && mode === "start" && (
            <p className={styles.note}>
              The book you&apos;re reading now goes back to the top of your
              list, with your page kept.
            </p>
          )}
          {notes.length > 0 && (
            <ul className={styles.bookNotes}>
              {notes.map((n) => (
                <NoteRow key={n.id} n={n} today={today} />
              ))}
            </ul>
          )}
          {act.error && (
            <p className="error" role="alert">
              {act.error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function NoteRow({
  n,
  today,
  bookTitle,
}: {
  n: NoteView;
  today: string;
  bookTitle?: string;
}) {
  const del = useSubmit();
  return (
    <li className={styles.noteItem} data-kind={n.kind}>
      <div>
        <small className={styles.noteKind}>
          {n.kind === "quote"
            ? "Quote"
            : n.kind === "practice"
              ? n.endedOn
                ? "Practised"
                : "Practising"
              : "Idea"}
          {n.page ? ` · p. ${n.page}` : ""}
          {bookTitle ? ` · ${bookTitle}` : ""}
          {n.day !== today
            ? ` · ${formatDay(n.day, { day: "numeric", month: "short" })}`
            : ""}
        </small>
        {n.kind === "quote" ? <q>{n.text}</q> : <span>{n.text}</span>}
      </div>
      <button
        type="button"
        className="icon-btn"
        aria-label="Delete this note"
        disabled={del.pending}
        onClick={() => {
          if (confirm("Delete this note?")) del.submit(() => deleteNote(n.id));
        }}
      >
        <IconX />
      </button>
    </li>
  );
}

function BookForm({
  book,
  shelf,
  onDone,
}: {
  book?: BookView;
  shelf?: string;
  onDone: () => void;
}) {
  const save = useSubmit(onDone);
  const del = useSubmit();
  return (
    <form
      className={`card ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const s = (k: string) => String(f.get(k) ?? "");
        const input = {
          title: s("title"),
          author: s("author"),
          shelf: s("shelf"),
          pages: s("pages").trim() ? Number(s("pages")) : null,
          note: s("note"),
        };
        save.submit(() =>
          book ? editLibraryBook(book.id, input) : addLibraryBook(input),
        );
      }}
    >
      <label className="field">
        Title
        <input
          className="input"
          name="title"
          required
          maxLength={200}
          defaultValue={book?.title}
          autoComplete="off"
        />
      </label>
      <label className="field">
        Author
        <input
          className="input"
          name="author"
          maxLength={120}
          defaultValue={book?.author}
          autoComplete="off"
        />
      </label>
      <div className={styles.formRow}>
        <label className="field">
          Shelf
          <select
            className="input"
            name="shelf"
            defaultValue={book?.shelf ?? shelf ?? "other"}
          >
            {SHELVES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Pages
          <input
            className="input"
            name="pages"
            inputMode="numeric"
            pattern="[0-9]*"
            defaultValue={book?.pages ?? ""}
            autoComplete="off"
          />
        </label>
      </div>
      <label className="field">
        Why read it
        <input
          className="input"
          name="note"
          maxLength={300}
          defaultValue={book?.note}
          placeholder="Who recommended it, what you want from it"
          autoComplete="off"
        />
      </label>
      {(save.error || del.error) && (
        <p className="error" role="alert">
          {save.error || del.error}
        </p>
      )}
      <div className={styles.rowActions}>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={save.pending}
        >
          {save.pending ? "Saving…" : book ? "Save" : "Add the book"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Cancel
        </button>
        {book && (
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-danger"
            disabled={del.pending}
            onClick={() => {
              if (
                confirm(`Remove ${book.title} and its notes from your library?`)
              )
                del.submit(() => removeBook(book.id));
            }}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}
