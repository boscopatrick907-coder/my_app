"use client";

import { useState } from "react";
import { finishBook, moveBook, startBook } from "@/app/mind-actions";
import { IconChevron } from "@/components/icons";
import { Tabs } from "@/components/tabs";
import { addDays, formatDay } from "@/lib/dates";
import { bookGoal, pace, shelfLabel } from "@/lib/mind";
import { useSubmit } from "@/lib/use-submit";
import { LibraryTab } from "./library-tab";
import styles from "./mind.module.css";
import { NotesTab } from "./notes-tab";
import { NoteForm, PageForm, PracticeCard, Progress } from "./parts";
import type { BookView, LogView, NoteView } from "./types";

const short = (d: string) => formatDay(d, { day: "numeric", month: "short" });

export function MindBoard(props: {
  today: string;
  books: BookView[];
  logs: LogView[];
  notes: NoteView[];
  checks: { noteId: string; day: string }[];
}) {
  const { today, books, notes } = props;
  const current =
    books.find((b) => b.status === "reading" && b.kind === "book") ?? null;
  const active = notes.filter((n) => n.kind === "practice" && !n.endedOn);
  return (
    <>
      <header className={styles.head}>
        <h1 className="display">Mind</h1>
        <p>
          School first, then the books that make you better with people, money
          and yourself. Read every night; keep one idea; practise it.
        </p>
      </header>
      <Tabs
        label="Mind"
        tabs={[
          {
            id: "reading",
            label: "Reading",
            content: (
              <ReadingTab {...props} current={current} practices={active} />
            ),
          },
          {
            id: "library",
            label: "Library",
            count: String(books.filter((b) => b.kind === "book").length),
            content: <LibraryTab books={books} notes={notes} today={today} />,
          },
          {
            id: "notes",
            label: "Notes",
            count: String(notes.length),
            content: (
              <NotesTab
                books={books}
                notes={notes}
                today={today}
                checks={props.checks}
              />
            ),
          },
        ]}
      />
    </>
  );
}

function ReadingTab({
  today,
  books,
  logs,
  notes,
  checks,
  current,
  practices,
}: {
  today: string;
  books: BookView[];
  logs: LogView[];
  notes: NoteView[];
  checks: { noteId: string; day: string }[];
  current: BookView | null;
  practices: NoteView[];
}) {
  const goal = bookGoal(today);
  const finished = books.filter(
    (b) =>
      b.kind === "book" &&
      b.status === "done" &&
      b.doneOn &&
      b.doneOn >= `${goal.year}-01-01`,
  );
  const queue = books.filter((b) => b.kind === "book" && b.status === "todo");
  const left = current?.pages ? current.pages - current.page : null;
  const p = pace(logs, today, left);
  const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const readDays = new Set(logs.map((l) => l.day));
  const weekPages = logs
    .filter((l) => l.day > addDays(today, -7))
    .reduce((s, l) => s + l.pages, 0);
  const toReview = finished.find((b) => !b.takeaway);
  const title = (id: string) => books.find((b) => b.id === id)?.title ?? "";

  return (
    <div className={styles.tab}>
      {current ? (
        <section className={styles.now} aria-labelledby="now-title">
          <small>Reading now · {shelfLabel(current.shelf)}</small>
          <h2 id="now-title">{current.title}</h2>
          <span className={styles.nowAuthor}>{current.author}</span>
          <Progress
            page={current.page}
            pages={current.pages}
            label={`Progress in ${current.title}`}
          />
          <span className={`num ${styles.nowMeta}`}>
            {current.pages
              ? `Page ${current.page} of ${current.pages}`
              : `Page ${current.page}`}
            {p.finish
              ? ` · at ${p.perDay} pages a day you finish on ${short(p.finish)}`
              : ""}
          </span>
          <PageForm
            bookId={current.id}
            page={current.page}
            pages={current.pages}
          />
          <details className={styles.nowMore}>
            <summary>Write a note from this book</summary>
            <NoteForm bookId={current.id} page={current.page} />
          </details>
        </section>
      ) : (
        <NextUp book={queue[0] ?? null} />
      )}

      {toReview && <FinishCard book={toReview} />}

      <dl className={styles.kpis}>
        <div>
          <dt>Books by {short(goal.end)}</dt>
          <dd className="num">
            {finished.length} of {goal.target}
            <small data-ok={finished.length >= goal.expected || undefined}>
              {finished.length >= goal.expected
                ? "On track"
                : `${goal.expected} by now to stay on track`}
            </small>
          </dd>
        </div>
        <div>
          <dt>Pages this week</dt>
          <dd className="num">
            {weekPages}
            <small>{p.perDay} a day lately</small>
          </dd>
        </div>
        <div className={styles.kpiWide}>
          <dt>Nights read, last 14 days</dt>
          <dd className="num">
            {days14.filter((d) => readDays.has(d)).length}
            <span className={styles.dotsLight} aria-hidden="true">
              {days14.map((d) => (
                <i key={d} data-on={readDays.has(d) || undefined} />
              ))}
            </span>
          </dd>
        </div>
      </dl>

      {practices.length > 0 && (
        <section className={styles.section} aria-labelledby="practice-title">
          <h2 id="practice-title">What you&apos;re practising</h2>
          {practices.map((n) => (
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

      <section className={styles.section} aria-labelledby="queue-title">
        <div className={styles.sectionHead}>
          <h2 id="queue-title">Up next</h2>
          <span>Reading order until June</span>
        </div>
        {queue.length ? (
          <ol className={styles.queue}>
            {queue.slice(0, 12).map((b, i) => (
              <QueueRow
                key={b.id}
                b={b}
                first={i === 0}
                last={i === Math.min(queue.length, 12) - 1}
                current={!!current}
              />
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>
            Nothing queued. Add books in the Library.
          </p>
        )}
        {queue.length > 12 && (
          <p className={styles.note}>
            {queue.length - 12} more in the Library.
          </p>
        )}
      </section>

      {finished.length > 0 && (
        <section className={styles.section} aria-labelledby="done-title">
          <h2 id="done-title">Finished in {goal.year}</h2>
          <ul className={styles.doneList}>
            {finished.map((b) => (
              <li key={b.id}>
                <b>{b.title}</b>
                <small>
                  {b.doneOn && short(b.doneOn)}
                  {b.rating ? ` · ${"★".repeat(b.rating)}` : ""}
                  {` · ${notes.filter((n) => n.bookId === b.id).length} notes`}
                </small>
                {b.takeaway && <q>{b.takeaway}</q>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function NextUp({ book }: { book: BookView | null }) {
  if (!book)
    return (
      <p className={styles.empty}>Pick a book in the Library and start it.</p>
    );
  return (
    <section className={styles.now} aria-labelledby="next-title">
      <small>No book open. Next in your order</small>
      <h2 id="next-title">{book.title}</h2>
      <span className={styles.nowAuthor}>{book.author}</span>
      {book.note && <span className={styles.nowMeta}>{book.note}</span>}
      <StartForm book={book} light />
    </section>
  );
}

export function StartForm({
  book,
  light,
}: {
  book: BookView;
  light?: boolean;
}) {
  const start = useSubmit();
  return (
    <form
      className={light ? styles.pageForm : styles.startForm}
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(
          new FormData(e.currentTarget).get("pages") ?? "",
        ).trim();
        start.submit(() => startBook(book.id, v ? Number(v) : null));
      }}
    >
      <label className="field" htmlFor={`pages-${book.id}`}>
        Pages in your copy
      </label>
      <input
        id={`pages-${book.id}`}
        className="input"
        name="pages"
        inputMode="numeric"
        pattern="[0-9]*"
        required
        defaultValue={book.pages ?? ""}
        placeholder="e.g. 240"
        autoComplete="off"
      />
      <button
        type="submit"
        className={`btn btn-sm ${light ? "btn-primary" : "btn-primary"}`}
        disabled={start.pending}
      >
        {start.pending ? "Starting…" : "Start reading"}
      </button>
      {start.error && (
        <p className="error" role="alert">
          {start.error}
        </p>
      )}
    </form>
  );
}

function QueueRow({
  b,
  first,
  last,
  current,
}: {
  b: BookView;
  first: boolean;
  last: boolean;
  current: boolean;
}) {
  const act = useSubmit();
  const [starting, setStarting] = useState(false);
  return (
    <li className={styles.queueRow}>
      <div className={styles.queueText}>
        <b>{b.title}</b>
        <small>
          {b.author} · {shelfLabel(b.shelf)}
        </small>
        {b.note && <small className={styles.queueNote}>{b.note}</small>}
      </div>
      <div className={styles.queueActions}>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${b.title} earlier`}
          disabled={first || act.pending}
          onClick={() => act.submit(() => moveBook(b.id, -1))}
        >
          <IconChevron dir="up" />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${b.title} later`}
          disabled={last || act.pending}
          onClick={() => act.submit(() => moveBook(b.id, 1))}
        >
          <IconChevron dir="down" />
        </button>
        {!current && first && !starting && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setStarting(true)}
          >
            Start
          </button>
        )}
      </div>
      {starting && <StartForm book={b} />}
      {act.error && (
        <p className="error" role="alert">
          {act.error}
        </p>
      )}
    </li>
  );
}

function FinishCard({ book }: { book: BookView }) {
  const [rating, setRating] = useState<number | null>(book.rating);
  const save = useSubmit();
  return (
    <form
      className={`card ${styles.finish}`}
      onSubmit={(e) => {
        e.preventDefault();
        save.submit(() =>
          finishBook(book.id, {
            takeaway: String(
              new FormData(e.currentTarget).get("takeaway") ?? "",
            ),
            rating,
          }),
        );
      }}
    >
      <h2 className={styles.finishTitle}>You finished {book.title}</h2>
      <label className="field">
        The one thing you&apos;ll keep from it
        <textarea
          className="input"
          name="takeaway"
          rows={2}
          maxLength={500}
          required
          placeholder="In your own words, and what you'll do with it"
        />
      </label>
      <div className={styles.stars} role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} of 5`}
            data-on={(rating ?? 0) >= n || undefined}
            onClick={() => setRating(n)}
          >
            ★
          </button>
        ))}
      </div>
      {save.error && (
        <p className="error" role="alert">
          {save.error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={save.pending}>
        {save.pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
