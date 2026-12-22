"use client";

import Link from "next/link";
import { useState } from "react";
import { addBook, addHabit, deleteBook, deleteHabit, levelUp, saveCode, setBookStatus, updateHabit } from "@/app/plan-actions";
import { IconCheck, IconLink, IconPencil, IconPlus, IconX } from "@/components/icons";
import { Sheet, SheetActions } from "@/components/sheet";
import { LEVELS, LIFE_AREAS, WEEKS_TO_LEVEL_UP, lifeArea } from "@/lib/plan";
import { useSubmit } from "@/lib/use-submit";
import styles from "./plan.module.css";

type AreaView = {
  id: string;
  level: number;
  metInARow: number;
  canLevelUp: boolean;
  lastScore: number | null;
  weekPct: number | null;
};
type BookView = { id: string; title: string; author: string; area: string; note: string; status: "todo" | "reading" | "done" };
type HabitView = { id: string; area: string; title: string; cadence: "day" | "week"; target: number; auto: string | null; linked: boolean };

export function PlanBoard(props: {
  monthLabel: string;
  focus: string[];
  lastSentence: string;
  code: string;
  areas: AreaView[];
  books: BookView[];
  habits: HabitView[];
}) {
  const ordered = [...props.areas].sort((a, b) => focusRank(props.focus, a.id) - focusRank(props.focus, b.id));
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 className="display">My plan</h1>
          <p>Eight areas, four levels each. Move up after meeting a level 4 weeks in a row.</p>
        </div>
        <Link href="/plan/review" className="btn btn-primary">
          Weekly review
        </Link>
      </header>

      <section className={styles.focus} aria-labelledby="focus-title">
        <div>
          <h2 id="focus-title">Focus for {props.monthLabel}</h2>
          <p className={styles.focusNames}>
            {props.focus.length ? props.focus.map((f) => lifeArea(f).name).join(" and ") : "No focus areas yet"}
          </p>
          <p className={styles.focusNote}>Only two areas get extra effort each month. Every other area keeps its daily minimum.</p>
        </div>
        {props.lastSentence && (
          <blockquote className={styles.sentence}>
            <small>Last month you wrote</small>
            <p>{props.lastSentence}</p>
          </blockquote>
        )}
      </section>

      <ul className={styles.areas}>
        {ordered.map((a) => (
          <AreaCard key={a.id} a={a} focus={props.focus.includes(a.id)} />
        ))}
      </ul>

      <div className={styles.cols}>
        <CodeCard code={props.code} />
        <Books books={props.books} />
      </div>

      <Habits habits={props.habits} />
    </>
  );
}

const focusRank = (focus: string[], id: string) =>
  focus.includes(id) ? focus.indexOf(id) : 10 + LIFE_AREAS.findIndex((a) => a.id === id);

/* ---------- area card ---------- */

function AreaCard({ a, focus }: { a: AreaView; focus: boolean }) {
  const info = lifeArea(a.id);
  const level = LEVELS[a.level - 1];
  const { pending, error, submit } = useSubmit();
  const maxed = a.level >= 4;
  return (
    <li className={`card ${styles.area}`} data-focus={focus || undefined}>
      <div className={styles.areaTop}>
        <h2>
          {info.name}
          {focus && <span className={styles.focusTag}>Focus</span>}
        </h2>
        <div className={styles.level} role="img" aria-label={`Level ${a.level} of 4: ${level.name}`}>
          <span className={styles.levelPips} aria-hidden="true">
            {LEVELS.map((l) => (
              <i key={l.n} data-on={l.n <= a.level || undefined} />
            ))}
          </span>
          <b>
            Level {a.level}: {level.name}
          </b>
        </div>
      </div>
      <p className={styles.why}>{info.why}</p>

      <div className={styles.criteria}>
        <small>{maxed ? "Mastery: keep it up" : `Meet this ${WEEKS_TO_LEVEL_UP} weeks in a row to reach level ${a.level + 1}`}</small>
        <p>{info.levels[a.level - 1]}</p>
      </div>

      <dl className={styles.stats}>
        <div>
          <dt>Weeks met in a row</dt>
          <dd>
            <span className={styles.weeks} aria-hidden="true">
              {Array.from({ length: WEEKS_TO_LEVEL_UP }, (_, i) => (
                <i key={i} data-on={i < a.metInARow || undefined} />
              ))}
            </span>
            <span className="num">
              {Math.min(a.metInARow, WEEKS_TO_LEVEL_UP)} of {WEEKS_TO_LEVEL_UP}
            </span>
          </dd>
        </div>
        <div>
          <dt>Minimums this week</dt>
          <dd className="num">{a.weekPct === null ? "None due yet" : `${a.weekPct}%`}</dd>
        </div>
        <div>
          <dt>Last score</dt>
          <dd className="num">{a.lastScore === null ? "Not scored" : `${a.lastScore} / 10`}</dd>
        </div>
      </dl>

      {a.canLevelUp && (
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => submit(() => levelUp(a.id))}>
          Move up to level {a.level + 1}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <details className={styles.ladder}>
        <summary>All four levels</summary>
        <ol>
          {info.levels.map((text, i) => (
            <li key={i} data-state={i + 1 < a.level ? "done" : i + 1 === a.level ? "now" : undefined}>
              <b>
                {LEVELS[i].name}
                {i + 1 < a.level && <IconCheck width={14} height={14} aria-label="reached" />}
              </b>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </details>
    </li>
  );
}

/* ---------- the code ---------- */

function CodeCard({ code }: { code: string }) {
  const [editing, setEditing] = useState(false);
  const { pending, error, submit } = useSubmit(() => setEditing(false));
  const lines = code.split("\n").filter(Boolean);
  return (
    <section className={`card ${styles.panel}`} aria-labelledby="code-title">
      <div className={styles.panelHead}>
        <h2 id="code-title">My code</h2>
        {!editing && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </div>
      <p className={styles.panelNote}>Reread it every morning: it shows on Today until you tick it.</p>
      {editing ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            const text = String(new FormData(e.currentTarget).get("code"));
            submit(() => saveCode(text));
          }}
        >
          <label className="field">
            One rule per line
            <textarea className="input" name="code" rows={9} defaultValue={code} autoFocus />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className={styles.formActions}>
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Saving…" : "Save code"}
            </button>
          </div>
        </form>
      ) : lines.length ? (
        <ol className={styles.code}>
          {lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      ) : (
        <p className={styles.panelNote}>Write the rules you want to live by.</p>
      )}
    </section>
  );
}

/* ---------- reading list ---------- */

function Books({ books }: { books: BookView[] }) {
  const [adding, setAdding] = useState(false);
  const { error, submit } = useSubmit();
  const read = books.filter((b) => b.status === "done").length;
  return (
    <section className={`card ${styles.panel}`} aria-labelledby="books-title">
      <div className={styles.panelHead}>
        <h2 id="books-title">Reading list</h2>
        <span className="num">
          {read} of {books.length} read
        </span>
      </div>
      <p className={styles.panelNote}>In this order. Your 10 pages a day go to the book you&apos;re reading.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ol className={styles.books}>
        {books.map((b) => (
          <li key={b.id} data-status={b.status}>
            <div className={styles.bookText}>
              <b>{b.title}</b>
              <small>
                {[b.author, lifeArea(b.area).name, b.note].filter(Boolean).join(", ")}
              </small>
            </div>
            <div className={styles.bookActions}>
              {b.status === "reading" && (
                <>
                  <span className={styles.readingTag}>Reading</span>
                  <button type="button" className="btn btn-sm" onClick={() => submit(() => setBookStatus(b.id, "done"))}>
                    Finished
                  </button>
                </>
              )}
              {b.status === "todo" && (
                <>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => submit(() => setBookStatus(b.id, "reading"))}>
                    Start
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove ${b.title}`}
                    onClick={() => confirm(`Remove "${b.title}" from your list?`) && submit(() => deleteBook(b.id))}
                  >
                    <IconX />
                  </button>
                </>
              )}
              {b.status === "done" && (
                <button
                  type="button"
                  className={styles.doneBtn}
                  aria-label={`${b.title}: read. Mark as not read`}
                  onClick={() => submit(() => setBookStatus(b.id, "todo"))}
                >
                  <IconCheck width={16} height={16} />
                  Read
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className={`btn btn-ghost btn-sm ${styles.addBtn}`} onClick={() => setAdding(true)}>
        <IconPlus width={18} height={18} />
        Add a book
      </button>
      {adding && <BookSheet onClose={() => setAdding(false)} />}
    </section>
  );
}

function BookSheet({ onClose }: { onClose: () => void }) {
  const { pending, error, submit } = useSubmit(onClose);
  return (
    <Sheet title="Add a book" onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit(() => addBook({ title: String(f.get("title")), author: String(f.get("author")), area: String(f.get("area")) }));
        }}
      >
        <label className="field">
          Title
          <input className="input" name="title" required maxLength={160} autoFocus />
        </label>
        <div className={styles.two}>
          <label className="field">
            Author
            <input className="input" name="author" maxLength={120} />
          </label>
          <label className="field">
            Area
            <AreaSelect name="area" defaultValue="mind" />
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Adding…" : "Add book"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}

/* ---------- minimums and habits ---------- */

function Habits({ habits }: { habits: HabitView[] }) {
  const [editing, setEditing] = useState<HabitView | "new" | null>(null);
  return (
    <section className={styles.habits} aria-labelledby="habits-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="habits-title">Daily minimums and weekly habits</h2>
          <p className={styles.panelNote}>Keep each one small enough to do on a bad day.</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setEditing("new")}>
          <IconPlus width={18} height={18} />
          Add
        </button>
      </div>
      <div className={styles.habitGrid}>
        {LIFE_AREAS.map((a) => {
          const list = habits.filter((h) => h.area === a.id);
          if (!list.length) return null;
          return (
            <div key={a.id} className={styles.habitArea}>
              <h3>{a.name}</h3>
              <ul>
                {list.map((h) => (
                  <li key={h.id}>
                    <span className={styles.habitTitle}>
                      {h.title}
                      <small>
                        {h.cadence === "day" ? "Daily" : h.target > 1 ? `${h.target} times a week` : "Once a week"}
                        {h.linked && (
                          <>
                            {", "}
                            <IconLink width={12} height={12} aria-hidden="true" /> linked to your timetable
                          </>
                        )}
                        {h.auto === "journal" && ", done when you write your journal"}
                        {h.auto === "expense" && ", done when you log an expense"}
                      </small>
                    </span>
                    <button type="button" className="icon-btn" aria-label={`Edit ${h.title}`} onClick={() => setEditing(h)}>
                      <IconPencil />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {editing && <HabitSheet habit={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function HabitSheet({ habit, onClose }: { habit?: HabitView; onClose: () => void }) {
  const { pending, error, submit } = useSubmit(onClose);
  const [cadence, setCadence] = useState<"day" | "week">(habit?.cadence ?? "day");
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <Sheet title={habit ? "Edit habit" : "New habit"} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const input = {
            title: String(f.get("title")),
            area: String(f.get("area")),
            cadence,
            target: cadence === "week" ? Number(f.get("target")) : 1,
          };
          submit(() => (habit ? updateHabit(habit.id, input) : addHabit(input)));
        }}
      >
        <label className="field">
          Habit
          <input className="input" name="title" required maxLength={140} defaultValue={habit?.title} placeholder="10 minutes of stretching" autoFocus />
        </label>
        <div className={styles.two}>
          <label className="field">
            Area
            <AreaSelect name="area" defaultValue={habit?.area ?? "body"} />
          </label>
          <fieldset className={styles.seg}>
            <legend>How often</legend>
            <div>
              <button type="button" aria-pressed={cadence === "day"} onClick={() => setCadence("day")}>
                Every day
              </button>
              <button type="button" aria-pressed={cadence === "week"} onClick={() => setCadence("week")}>
                Each week
              </button>
            </div>
          </fieldset>
        </div>
        {cadence === "week" && (
          <label className="field">
            Times a week
            <input className="input" name="target" type="number" min={1} max={7} defaultValue={habit?.target ?? 1} required />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          {habit &&
            (confirmDelete ? (
              <button type="button" className="btn btn-danger" disabled={pending} onClick={() => submit(() => deleteHabit(habit.id))}>
                Delete for good
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-danger" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            ))}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : habit ? "Save habit" : "Add habit"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}

function AreaSelect({ name, defaultValue }: { name: string; defaultValue: string }) {
  return (
    <select className="input" name={name} defaultValue={defaultValue}>
      {LIFE_AREAS.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );
}
