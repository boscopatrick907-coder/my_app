"use client";

import Link from "next/link";
import { useState } from "react";
import {
  addBook,
  addHabit,
  deleteBook,
  deleteHabit,
  levelUp,
  saveAreaDefinition,
  saveCode,
  saveTakeaway,
  setBookStatus,
  updateBook,
  updateHabit,
} from "@/app/plan-actions";
import {
  IconCheck,
  IconExternal,
  IconLink,
  IconPencil,
  IconPlus,
} from "@/components/icons";
import { Motif } from "@/components/ndop";
import { Sheet, SheetActions } from "@/components/sheet";
import { Tabs } from "@/components/tabs";
import {
  LEVELS,
  LIFE_AREAS,
  READING_KINDS,
  WEEKS_TO_LEVEL_UP,
  lifeArea,
  type ReadingKind,
} from "@/lib/plan";
import { useSubmit } from "@/lib/use-submit";
import styles from "./plan.module.css";

type AreaView = {
  id: string;
  level: number;
  identity: string;
  criteria: string[];
  customized: boolean;
  metInARow: number;
  canLevelUp: boolean;
  lastScore: number | null;
  weekPct: number | null;
};
type Status = "todo" | "reading" | "done";
type ReadingView = {
  id: string;
  title: string;
  author: string;
  area: string;
  note: string;
  kind: ReadingKind;
  url: string | null;
  takeaway: string;
  status: Status;
};
type HabitView = {
  id: string;
  area: string;
  title: string;
  cadence: "day" | "week";
  target: number;
  auto: string | null;
  linked: boolean;
};

export function PlanBoard(props: {
  monthLabel: string;
  focus: string[];
  lastSentence: string;
  code: string;
  areas: AreaView[];
  books: ReadingView[];
  habits: HabitView[];
}) {
  const ordered = [...props.areas].sort(
    (a, b) => focusRank(props.focus, a.id) - focusRank(props.focus, b.id),
  );
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 className="display">My plan</h1>
          <p>
            Who you&apos;re becoming in each area, and the small actions that
            prove it.
          </p>
        </div>
        <Link href="/plan/review" className="btn btn-primary">
          Weekly review
        </Link>
      </header>

      <section className={styles.focus} aria-labelledby="focus-title">
        <div className={`ndop-texture ${styles.focusTex}`} aria-hidden="true" />
        <div className={styles.focusBody}>
          <h2 id="focus-title">Focus for {props.monthLabel}</h2>
          <p className={styles.focusNames}>
            {props.focus.length
              ? props.focus.map((f) => lifeArea(f).name).join(" and ")
              : "No focus areas yet"}
          </p>
          <p className={styles.focusNote}>
            Two areas get extra effort this month. Every other area keeps its
            daily minimum.
          </p>
        </div>
        {props.lastSentence && (
          <blockquote className={styles.sentence}>
            <small>Last month you wrote</small>
            <p>{props.lastSentence}</p>
          </blockquote>
        )}
      </section>

      <Tabs
        label="My plan"
        tabs={[
          {
            id: "areas",
            label: "Areas",
            content: (
              <>
                <p className={styles.tabHint}>
                  Tap an area to see its level and what moves you up.
                </p>
                <ul className={styles.areas}>
                  {ordered.map((a) => (
                    <AreaCard
                      key={a.id}
                      a={a}
                      focus={props.focus.includes(a.id)}
                    />
                  ))}
                </ul>
              </>
            ),
          },
          {
            id: "habits",
            label: "Habits",
            content: <Habits habits={props.habits} />,
          },
          {
            id: "reading",
            label: "Reading",
            content: <Reading items={props.books} />,
          },
          {
            id: "code",
            label: "Code",
            content: <CodeCard code={props.code} />,
          },
        ]}
      />
    </>
  );
}

const focusRank = (focus: string[], id: string) =>
  focus.includes(id)
    ? focus.indexOf(id)
    : 10 + LIFE_AREAS.findIndex((a) => a.id === id);

/* ---------- area card ---------- */

function AreaCard({ a, focus }: { a: AreaView; focus: boolean }) {
  const info = lifeArea(a.id);
  const level = LEVELS[a.level - 1];
  const { pending, error, submit } = useSubmit();
  const [editing, setEditing] = useState(false);
  const maxed = a.level >= 4;
  return (
    <li className={`card ${styles.area}`} data-focus={focus || undefined}>
      <details className={styles.areaBox}>
        <summary className={styles.areaSum}>
          <span className={styles.areaName}>
            <b>{info.name}</b>
            {focus && <span className={styles.focusTag}>Focus</span>}
            {a.canLevelUp && (
              <span className={styles.readyTag}>Ready to level up</span>
            )}
          </span>
          <span className={styles.level}>
            <span
              className={styles.levelPips}
              role="img"
              aria-label={`Level ${a.level} of 4`}
            >
              {LEVELS.map((l) => (
                <Motif
                  key={l.n}
                  kind={0}
                  on={l.n <= a.level}
                  className={styles.pip}
                  tone="light"
                />
              ))}
            </span>
            Level {a.level}: {level.name}
          </span>
        </summary>
        <div className={styles.areaBody}>
          <div className={styles.areaTop}>
            <p className={styles.identity}>{a.identity}</p>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Edit ${info.name}: who I'm becoming and the levels`}
              onClick={() => setEditing(true)}
            >
              <IconPencil />
            </button>
          </div>

          <div className={styles.criteria}>
            <small>
              {maxed
                ? "Mastery: keep proving it"
                : `Prove this ${WEEKS_TO_LEVEL_UP} weeks in a row to reach level ${a.level + 1}`}
            </small>
            <p>{a.criteria[a.level - 1]}</p>
          </div>

          <dl className={styles.stats}>
            <div>
              <dt>Weeks in a row</dt>
              <dd>
                <span className={styles.weeks} aria-hidden="true">
                  {Array.from({ length: WEEKS_TO_LEVEL_UP }, (_, i) => (
                    <i key={i} data-on={i < a.metInARow || undefined} />
                  ))}
                </span>
                <span className="num">
                  {Math.min(a.metInARow, WEEKS_TO_LEVEL_UP)} of{" "}
                  {WEEKS_TO_LEVEL_UP}
                </span>
              </dd>
            </div>
            <div>
              <dt>Minimums this week</dt>
              <dd className="num">
                {a.weekPct === null ? "None due yet" : `${a.weekPct}%`}
              </dd>
            </div>
            <div>
              <dt>Last score</dt>
              <dd className="num">
                {a.lastScore === null ? "Not scored" : `${a.lastScore} / 10`}
              </dd>
            </div>
          </dl>

          {a.canLevelUp && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending}
              onClick={() => submit(() => levelUp(a.id))}
            >
              Move up to level {a.level + 1}
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <details className={styles.ladder}>
            <summary>
              All four levels{a.customized ? ", in your words" : ""}
            </summary>
            <ol>
              {a.criteria.map((text, i) => (
                <li
                  key={i}
                  data-state={
                    i + 1 < a.level
                      ? "done"
                      : i + 1 === a.level
                        ? "now"
                        : undefined
                  }
                >
                  <b>
                    {LEVELS[i].name}
                    {i + 1 < a.level && (
                      <IconCheck width={14} height={14} aria-label="reached" />
                    )}
                  </b>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </details>
        </div>
      </details>
      {editing && <AreaSheet a={a} onClose={() => setEditing(false)} />}
    </li>
  );
}

function AreaSheet({ a, onClose }: { a: AreaView; onClose: () => void }) {
  const info = lifeArea(a.id);
  const { pending, error, submit } = useSubmit(onClose);
  const [key, setKey] = useState(0);
  const [defaults, setDefaults] = useState({
    identity: a.identity,
    criteria: a.criteria,
  });
  return (
    <Sheet title={info.name} onClose={onClose}>
      <form
        key={key}
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit(() =>
            saveAreaDefinition(a.id, {
              identity: String(f.get("identity")),
              criteria: [0, 1, 2, 3].map((i) => String(f.get(`c${i}`))),
            }),
          );
        }}
      >
        <label className="field">
          Who I&apos;m becoming
          <textarea
            className="input"
            name="identity"
            rows={2}
            maxLength={200}
            defaultValue={defaults.identity}
          />
        </label>
        <p className={styles.formHint}>
          Write it as if it&apos;s already true. Each level is what you have to
          prove, 4 weeks in a row, to move up.
        </p>
        {LEVELS.map((l, i) => (
          <label key={l.n} className="field">
            Level {l.n}: {l.name}
            <textarea
              className="input"
              name={`c${i}`}
              rows={2}
              maxLength={200}
              defaultValue={defaults.criteria[i]}
              required
            />
          </label>
        ))}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setDefaults({
                identity: info.identity,
                criteria: [...info.levels],
              });
              setKey((k) => k + 1);
            }}
          >
            Use the plan&apos;s words
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}

/* ---------- the code ---------- */

function CodeCard({ code }: { code: string }) {
  const [editing, setEditing] = useState(false);
  const { pending, error, submit } = useSubmit(() => setEditing(false));
  const lines = code.split("\n").filter(Boolean);
  return (
    <section
      className={`card ${styles.panel} ${styles.codePanel}`}
      aria-labelledby="code-title"
    >
      <div className={styles.panelHead}>
        <h2 id="code-title">My code</h2>
        {!editing && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        )}
      </div>
      <p className={styles.panelNote}>
        The rules you live by. Reread them every morning: they show on Today
        until you tick them.
      </p>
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
            <textarea
              className="input"
              name="code"
              rows={9}
              defaultValue={code}
              autoFocus
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className={styles.formActions}>
            <button
              type="button"
              className="btn"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pending}
            >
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

/* ---------- reading: books, articles, papers, talks ---------- */

type Editing =
  | { kind: "new"; defaultKind: ReadingKind }
  | { kind: "edit"; item: ReadingView }
  | { kind: "finish"; item: ReadingView };

function Reading({ items }: { items: ReadingView[] }) {
  const [tab, setTab] = useState<"book" | "other">("book");
  const [editing, setEditing] = useState<Editing | null>(null);
  const { error, submit } = useSubmit();
  const list = items.filter((b) =>
    tab === "book" ? b.kind === "book" : b.kind !== "book",
  );
  const read = list.filter((b) => b.status === "done").length;
  const kindLabel = (k: ReadingKind) =>
    READING_KINDS.find((x) => x.id === k)?.label ?? "Book";
  return (
    <section className={`card ${styles.panel}`} aria-labelledby="books-title">
      <div className={styles.panelHead}>
        <h2 id="books-title">Reading</h2>
        <span className="num">
          {read} of {list.length} done
        </span>
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Reading list">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "book"}
          onClick={() => setTab("book")}
        >
          Books
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "other"}
          onClick={() => setTab("other")}
        >
          Articles, papers and talks
        </button>
      </div>
      <p className={styles.panelNote}>
        {tab === "book"
          ? "In this order, one at a time. Your 10 pages a day go here."
          : "Short reads for the weekend or between blocks. Save one takeaway from each."}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ol className={styles.books} data-numbered={tab === "book" || undefined}>
        {list.map((b) => (
          <li key={b.id} data-status={b.status}>
            <div className={styles.bookText}>
              <b>
                {b.url ? (
                  <a href={b.url} target="_blank" rel="noopener noreferrer">
                    {b.title}
                    <IconExternal
                      width={13}
                      height={13}
                      aria-label="(opens in a new tab)"
                    />
                  </a>
                ) : (
                  b.title
                )}
              </b>
              <small>
                {b.kind !== "book" && (
                  <span className={styles.kindTag}>{kindLabel(b.kind)}</span>
                )}
                {[b.author, lifeArea(b.area).name, b.note]
                  .filter(Boolean)
                  .join(", ")}
              </small>
              {b.status === "done" && b.takeaway && (
                <p className={styles.takeaway}>{b.takeaway}</p>
              )}
            </div>
            <div className={styles.bookActions}>
              {b.status === "reading" && (
                <>
                  <span className={styles.readingTag}>Reading</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setEditing({ kind: "finish", item: b })}
                  >
                    Finished
                  </button>
                </>
              )}
              {b.status === "todo" && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => submit(() => setBookStatus(b.id, "reading"))}
                >
                  Start
                </button>
              )}
              {b.status === "done" && (
                <button
                  type="button"
                  className={styles.doneBtn}
                  aria-label={`${b.title}: done. ${b.takeaway ? "Edit the takeaway" : "Add a takeaway"}`}
                  onClick={() => setEditing({ kind: "finish", item: b })}
                >
                  <IconCheck width={16} height={16} />
                  Done
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                aria-label={`Edit ${b.title}`}
                onClick={() => setEditing({ kind: "edit", item: b })}
              >
                <IconPencil />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={`btn btn-ghost btn-sm ${styles.addBtn}`}
        onClick={() =>
          setEditing({
            kind: "new",
            defaultKind: tab === "book" ? "book" : "article",
          })
        }
      >
        <IconPlus width={18} height={18} />
        {tab === "book" ? "Add a book" : "Add an article, paper or talk"}
      </button>
      {editing?.kind === "new" && (
        <ReadingSheet
          defaultKind={editing.defaultKind}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === "edit" && (
        <ReadingSheet
          item={editing.item}
          defaultKind={editing.item.kind}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === "finish" && (
        <TakeawaySheet item={editing.item} onClose={() => setEditing(null)} />
      )}
    </section>
  );
}

function ReadingSheet({
  item,
  defaultKind,
  onClose,
}: {
  item?: ReadingView;
  defaultKind: ReadingKind;
  onClose: () => void;
}) {
  const { pending, error, submit } = useSubmit(onClose);
  const [kind, setKind] = useState<ReadingKind>(item?.kind ?? defaultKind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <Sheet
      title={
        item ? "Edit" : kind === "book" ? "Add a book" : "Add something to read"
      }
      onClose={onClose}
    >
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const input = {
            kind,
            title: String(f.get("title")),
            author: String(f.get("author")),
            area: String(f.get("area")),
            url: String(f.get("url") ?? ""),
            note: String(f.get("note") ?? ""),
          };
          submit(() => (item ? updateBook(item.id, input) : addBook(input)));
        }}
      >
        <fieldset className={styles.seg}>
          <legend>Type</legend>
          <div style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            {READING_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={kind === k.id}
                onClick={() => setKind(k.id)}
              >
                {k.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field">
          Title
          <input
            className="input"
            name="title"
            required
            maxLength={160}
            defaultValue={item?.title}
            autoFocus
          />
        </label>
        <div className={styles.two}>
          <label className="field">
            {kind === "paper"
              ? "Authors"
              : kind === "talk"
                ? "Speaker"
                : "Author"}
            <input
              className="input"
              name="author"
              maxLength={120}
              defaultValue={item?.author}
            />
          </label>
          <label className="field">
            Area
            <AreaSelect
              name="area"
              defaultValue={
                item?.area ?? (kind === "book" ? "mind" : "mission")
              }
            />
          </label>
        </div>
        <label className="field">
          <span>
            Link <small className={styles.opt}>(optional)</small>
          </span>
          <input
            className="input"
            name="url"
            type="url"
            inputMode="url"
            maxLength={500}
            defaultValue={item?.url ?? ""}
            placeholder="https://"
          />
        </label>
        <label className="field">
          <span>
            Note <small className={styles.opt}>(optional)</small>
          </span>
          <input
            className="input"
            name="note"
            maxLength={160}
            defaultValue={item?.note}
            placeholder="Why it's on the list"
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          {item &&
            (confirmDelete ? (
              <button
                type="button"
                className="btn btn-danger"
                disabled={pending}
                onClick={() => submit(() => deleteBook(item.id))}
              >
                Remove for good
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-danger"
                onClick={() => setConfirmDelete(true)}
              >
                Remove
              </button>
            ))}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : item ? "Save" : "Add to my list"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}

function TakeawaySheet({
  item,
  onClose,
}: {
  item: ReadingView;
  onClose: () => void;
}) {
  const { pending, error, submit } = useSubmit(onClose);
  const done = item.status === "done";
  return (
    <Sheet title={done ? "Your takeaway" : "Finished it"} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const t = String(new FormData(e.currentTarget).get("takeaway"));
          submit(async () => {
            const res = await saveTakeaway(item.id, t);
            if (!res.ok || done) return res;
            return setBookStatus(item.id, "done");
          });
        }}
      >
        <p className={styles.formHint}>
          <b>{item.title}</b>. What will you do differently because of it? One
          or two sentences.
        </p>
        <label className="field">
          <span>
            One takeaway <small className={styles.opt}>(optional)</small>
          </span>
          <textarea
            className="input"
            name="takeaway"
            rows={3}
            maxLength={600}
            defaultValue={item.takeaway}
            autoFocus
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          {done && (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={pending}
              onClick={() => submit(() => setBookStatus(item.id, "todo"))}
            >
              Mark as not done
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : done ? "Save takeaway" : "Mark as done"}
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
          <p className={styles.panelNote}>
            The small proofs of who you&apos;re becoming. Small enough to do on
            a bad day; change any of them.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setEditing("new")}
        >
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
                        {h.cadence === "day"
                          ? "Daily"
                          : h.target > 1
                            ? `${h.target} times a week`
                            : "Once a week"}
                        {h.linked && (
                          <>
                            {", "}
                            <IconLink
                              width={12}
                              height={12}
                              aria-hidden="true"
                            />{" "}
                            linked to your timetable
                          </>
                        )}
                        {h.auto === "journal" &&
                          ", done when you write your journal"}
                        {h.auto === "expense" &&
                          ", done when you log an expense"}
                        {h.auto === "github" &&
                          ", done when you push to GitHub"}
                        {h.auto === "learnlog" &&
                          ", done when you write what you learned"}
                        {h.auto === "ship" &&
                          ", done when you mark something shipped"}
                        {h.auto === "interview" &&
                          ", done when you log a problem interview"}
                      </small>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${h.title}`}
                      onClick={() => setEditing(h)}
                    >
                      <IconPencil />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {editing && (
        <HabitSheet
          habit={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function HabitSheet({
  habit,
  onClose,
}: {
  habit?: HabitView;
  onClose: () => void;
}) {
  const { pending, error, submit } = useSubmit(onClose);
  const [cadence, setCadence] = useState<"day" | "week">(
    habit?.cadence ?? "day",
  );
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
          submit(() =>
            habit ? updateHabit(habit.id, input) : addHabit(input),
          );
        }}
      >
        <label className="field">
          Habit
          <input
            className="input"
            name="title"
            required
            maxLength={140}
            defaultValue={habit?.title}
            placeholder="10 minutes of stretching"
            autoFocus
          />
        </label>
        <div className={styles.two}>
          <label className="field">
            Area
            <AreaSelect name="area" defaultValue={habit?.area ?? "body"} />
          </label>
          <fieldset className={styles.seg}>
            <legend>How often</legend>
            <div>
              <button
                type="button"
                aria-pressed={cadence === "day"}
                onClick={() => setCadence("day")}
              >
                Every day
              </button>
              <button
                type="button"
                aria-pressed={cadence === "week"}
                onClick={() => setCadence("week")}
              >
                Each week
              </button>
            </div>
          </fieldset>
        </div>
        {cadence === "week" && (
          <label className="field">
            Times a week
            <input
              className="input"
              name="target"
              type="number"
              min={1}
              max={7}
              defaultValue={habit?.target ?? 1}
              required
            />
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
              <button
                type="button"
                className="btn btn-danger"
                disabled={pending}
                onClick={() => submit(() => deleteHabit(habit.id))}
              >
                Delete for good
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-danger"
                onClick={() => setConfirmDelete(true)}
              >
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

function AreaSelect({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue: string;
}) {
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
