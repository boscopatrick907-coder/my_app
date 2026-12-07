"use client";

import { useOptimistic, useState, useTransition } from "react";
import {
  addMeasure,
  addStep,
  clearDoneSteps,
  createGoal,
  deleteGoal,
  deleteMeasure,
  deleteStep,
  loadStarterGoals,
  setMeasureValue,
  setStepDone,
  updateGoal,
  updateMeasure,
  type ActionResult,
} from "@/app/actions";
import { IconCheck, IconLink, IconMinus, IconPencil, IconPlus, IconX } from "@/components/icons";
import { Sheet, SheetActions } from "@/components/sheet";
import { AREAS, area } from "@/lib/areas";
import { daysBetween, formatDay } from "@/lib/dates";
import styles from "./goals.module.css";

export type MeasureView = { id: string; title: string; value: number; target: number; unit: string; source: string | null };
export type GoalView = {
  id: string;
  title: string;
  why: string;
  area: string;
  dueDate: string | null;
  measures: MeasureView[];
  steps: { id: string; title: string; done: boolean }[];
};
type BlockOption = { id: string; title: string; unit: string | null };

type Patch =
  | { t: "value"; id: string; value: number }
  | { t: "step"; id: string; done: boolean }
  | { t: "addStep"; goalId: string; id: string; title: string }
  | { t: "delStep"; id: string }
  | { t: "clearSteps"; goalId: string };

function reduce(goals: GoalView[], p: Patch): GoalView[] {
  return goals.map((g) => {
    switch (p.t) {
      case "value":
        return { ...g, measures: g.measures.map((m) => (m.id === p.id ? { ...m, value: p.value } : m)) };
      case "step":
        return { ...g, steps: g.steps.map((s) => (s.id === p.id ? { ...s, done: p.done } : s)) };
      case "addStep":
        return g.id === p.goalId ? { ...g, steps: [...g.steps, { id: p.id, title: p.title, done: false }] } : g;
      case "delStep":
        return { ...g, steps: g.steps.filter((s) => s.id !== p.id) };
      case "clearSteps":
        return g.id === p.goalId ? { ...g, steps: g.steps.filter((s) => !s.done) } : g;
    }
  });
}

const progressOf = (m: MeasureView) => (m.target > 0 ? Math.min(m.value / m.target, 1) : 0);
const goalProgress = (g: GoalView) => (g.measures.length ? g.measures.reduce((a, m) => a + progressOf(m), 0) / g.measures.length : 0);
const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-GB") : n.toLocaleString("en-GB", { maximumFractionDigits: 1 }));

type Editing =
  | { kind: "goal"; goal?: GoalView }
  | { kind: "measure"; goalId: string; measure?: MeasureView }
  | null;

export function GoalsBoard(props: { today: string; planYear: number; blocks: BlockOption[]; goals: GoalView[] }) {
  const { today, planYear, blocks } = props;
  const [goals, patch] = useOptimistic(props.goals, reduce);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);

  /** Run an action with an optional optimistic patch; show its error if it fails. */
  function act(fn: () => Promise<ActionResult>, p?: Patch) {
    setError(null);
    start(async () => {
      if (p) patch(p);
      const res = await fn();
      if (!res.ok) setError(res.error);
    });
  }

  const blockTitle = (id: string) => blocks.find((b) => b.id === id)?.title ?? "a deleted block";
  const sourceText = (source: string) => {
    if (source === "good-days") return "Counts your good days";
    const [kind, id] = source.split(":");
    return kind === "block-sum" ? `Adds up what you log on ${blockTitle(id)}` : `Counts the days you tick ${blockTitle(id)}`;
  };

  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 className="display">Goals</h1>
          <p>{goals.length ? "What you're working towards, and how far you've come." : "Decide what this year is for."}</p>
        </div>
        {goals.length > 0 && (
          <button type="button" className="btn btn-primary" onClick={() => setEditing({ kind: "goal" })}>
            <IconPlus width={18} height={18} />
            New goal
          </button>
        )}
      </header>

      {error && (
        <p className={`error ${styles.err}`} role="alert">
          {error}
        </p>
      )}

      {goals.length === 0 ? (
        <section className={`card ${styles.empty}`}>
          <h2 className="display">Start with a plan</h2>
          <p>
            Load five goals built around your timetable: clients for the business, a remote internship, AI engineering, your studies, and your health.
            Measures like study sessions and pages read fill in by themselves when you tick your day. Change anything afterwards.
          </p>
          <div className={styles.emptyActions}>
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => act(() => loadStarterGoals(planYear))}>
              {pending ? "Loading…" : `Load my ${planYear} plan`}
            </button>
            <button type="button" className="btn" onClick={() => setEditing({ kind: "goal" })}>
              Write my own goal
            </button>
          </div>
        </section>
      ) : (
        <ul className={styles.list}>
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              today={today}
              sourceText={sourceText}
              onEdit={() => setEditing({ kind: "goal", goal: g })}
              onAddMeasure={() => setEditing({ kind: "measure", goalId: g.id })}
              onEditMeasure={(m) => setEditing({ kind: "measure", goalId: g.id, measure: m })}
              act={act}
            />
          ))}
        </ul>
      )}

      {editing?.kind === "goal" && <GoalSheet goal={editing.goal} onClose={() => setEditing(null)} />}
      {editing?.kind === "measure" && (
        <MeasureSheet goalId={editing.goalId} measure={editing.measure} blocks={blocks} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function GoalCard({
  goal: g,
  today,
  sourceText,
  onEdit,
  onAddMeasure,
  onEditMeasure,
  act,
}: {
  goal: GoalView;
  today: string;
  sourceText: (s: string) => string;
  onEdit: () => void;
  onAddMeasure: () => void;
  onEditMeasure: (m: MeasureView) => void;
  act: (fn: () => Promise<ActionResult>, p?: Patch) => void;
}) {
  const a = area(g.area);
  const progress = goalProgress(g);
  const doneSteps = g.steps.filter((s) => s.done).length;
  const [stepDraft, setStepDraft] = useState("");
  const left = g.dueDate ? daysBetween(today, g.dueDate) : null;

  return (
    <li className={`card ${styles.goal}`} style={{ "--c": a.color } as React.CSSProperties}>
      <div className={styles.goalTop}>
        <div className={styles.goalText}>
          <p className={styles.meta}>
            <span className={styles.areaTag}>
              <i aria-hidden="true" />
              {a.name}
            </span>
            {g.dueDate && (
              <span className={left != null && left < 0 ? styles.late : undefined}>
                {left != null && left < 0 ? "Was due" : "Due"} {formatDay(g.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                {left != null && left >= 0 && left <= 60 && ` (${left === 0 ? "today" : `${left} days left`})`}
              </span>
            )}
          </p>
          <h2 className={`display ${styles.goalTitle}`}>{g.title}</h2>
          {g.why && <p className={styles.why}>{g.why}</p>}
        </div>
        <Ring value={progress} color={a.color} />
        <button type="button" className={`icon-btn ${styles.editGoal}`} aria-label={`Edit ${g.title}`} onClick={onEdit}>
          <IconPencil />
        </button>
      </div>

      <section className={styles.part} aria-label="Measures">
        <h3>How I&apos;ll know</h3>
        {g.measures.length === 0 && <p className={styles.hint}>Add a number to track, like clients signed or pages read.</p>}
        <ul className={styles.measures}>
          {g.measures.map((m) => (
            <li key={m.id} className={styles.measure}>
              <div className={styles.mLine}>
                <button type="button" className={styles.mTitle} onClick={() => onEditMeasure(m)}>
                  {m.title}
                </button>
                <span className={`${styles.mValue} num`}>
                  <b>{fmt(m.value)}</b> / {fmt(m.target)} {m.unit}
                </span>
              </div>
              <div
                className={styles.bar}
                role="progressbar"
                aria-label={m.title}
                aria-valuenow={Math.round(progressOf(m) * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {m.value > 0 && <i style={{ width: `${progressOf(m) * 100}%` }} />}
              </div>
              {m.source ? (
                <p className={styles.auto}>
                  <IconLink width={14} height={14} />
                  {sourceText(m.source)}
                </p>
              ) : (
                <ValueStepper measure={m} onChange={(v) => act(() => setMeasureValue(m.id, v), { t: "value", id: m.id, value: v })} />
              )}
            </li>
          ))}
        </ul>
        <button type="button" className={`btn btn-ghost btn-sm ${styles.addBtn}`} onClick={onAddMeasure}>
          <IconPlus width={16} height={16} />
          Add a measure
        </button>
      </section>

      <section className={styles.part} aria-label="Steps">
        <div className={styles.partHead}>
          <h3>
            Next steps{g.steps.length > 0 && <span className="num"> ({doneSteps} of {g.steps.length} done)</span>}
          </h3>
          {doneSteps > 0 && (
            <button type="button" className={`btn btn-ghost btn-sm ${styles.clear}`} onClick={() => act(() => clearDoneSteps(g.id), { t: "clearSteps", goalId: g.id })}>
              Clear done
            </button>
          )}
        </div>
        <ul className={styles.steps}>
          {g.steps.map((s) => (
            <li key={s.id} className={styles.step} data-done={s.done || undefined}>
              <label>
                <input
                  type="checkbox"
                  checked={s.done}
                  disabled={s.id.startsWith("tmp-")}
                  onChange={(e) => act(() => setStepDone(s.id, e.target.checked), { t: "step", id: s.id, done: e.target.checked })}
                />
                <span className={styles.box} aria-hidden="true">
                  <IconCheck />
                </span>
                <span>{s.title}</span>
              </label>
              {!s.id.startsWith("tmp-") && (
                <button type="button" className={`icon-btn ${styles.delStep}`} aria-label={`Delete step: ${s.title}`} onClick={() => act(() => deleteStep(s.id), { t: "delStep", id: s.id })}>
                  <IconX />
                </button>
              )}
            </li>
          ))}
        </ul>
        <form
          className={styles.addStep}
          onSubmit={(e) => {
            e.preventDefault();
            const title = stepDraft.trim();
            if (!title) return;
            setStepDraft("");
            act(() => addStep(g.id, title), { t: "addStep", goalId: g.id, id: `tmp-${Date.now()}`, title });
          }}
        >
          <input className="input" value={stepDraft} onChange={(e) => setStepDraft(e.target.value)} placeholder="Add a step" aria-label={`Add a step to ${g.title}`} maxLength={200} />
          <button type="submit" className="btn" disabled={!stepDraft.trim()}>
            Add
          </button>
        </form>
      </section>
    </li>
  );
}

function Ring({ value, color }: { value: number; color: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className={styles.ring} role="img" aria-label={`${Math.round(value * 100)}% done`}>
      <svg viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--empty)" strokeWidth="8" />
        {value > 0 && (
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(value * c, 0.01)} ${c}`}
            transform="rotate(-90 38 38)"
          />
        )}
      </svg>
      <b className="num">{Math.round(value * 100)}%</b>
    </div>
  );
}

function ValueStepper({ measure: m, onChange }: { measure: MeasureView; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft == null) return;
    const n = Number(draft.replace(",", "."));
    setDraft(null);
    if (Number.isFinite(n) && n >= 0 && n !== m.value) onChange(Math.round(n * 10) / 10);
  };
  return (
    <div className={styles.stepper}>
      <button type="button" className={styles.stepBtn} aria-label={`One less: ${m.title}`} disabled={m.value <= 0} onClick={() => onChange(Math.max(0, m.value - 1))}>
        <IconMinus />
      </button>
      <input
        className={`${styles.stepInput} num`}
        inputMode="decimal"
        aria-label={`${m.title}, current value`}
        value={draft ?? String(m.value)}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <button type="button" className={styles.stepBtn} aria-label={`One more: ${m.title}`} onClick={() => onChange(m.value + 1)}>
        <IconPlus />
      </button>
    </div>
  );
}

/* ---------- sheets ---------- */

function useSubmit(onClose: () => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const submit = (fn: () => Promise<ActionResult>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) onClose();
      else setError(res.error);
    });
  };
  return { pending, error, submit };
}

function GoalSheet({ goal, onClose }: { goal?: GoalView; onClose: () => void }) {
  const { pending, error, submit } = useSubmit(onClose);
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title={goal ? "Edit goal" : "New goal"} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const input = {
            title: String(f.get("title")),
            why: String(f.get("why")),
            area: String(f.get("area")),
            dueDate: String(f.get("dueDate") ?? ""),
          };
          const first = { title: String(f.get("mTitle") ?? "").trim(), target: Number(f.get("mTarget")), unit: String(f.get("mUnit") ?? "") };
          submit(() => (goal ? updateGoal(goal.id, input) : createGoal({ ...input, measures: first.title ? [first] : [] })));
        }}
      >
        <label className="field">
          Goal
          <input className="input" name="title" required maxLength={120} defaultValue={goal?.title} placeholder="Sign 5 driving schools" autoFocus />
        </label>
        <label className="field">
          <span>
            Why it matters <small className={styles.opt}>(optional)</small>
          </span>
          <input className="input" name="why" maxLength={200} defaultValue={goal?.why} placeholder="A business that pays for my studies" />
        </label>
        <div className={styles.two}>
          <label className="field">
            Area
            <select className="input" name="area" defaultValue={goal?.area ?? "biz"}>
              {AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>
              Due <small className={styles.opt}>(optional)</small>
            </span>
            <input className="input" type="date" name="dueDate" defaultValue={goal?.dueDate ?? ""} />
          </label>
        </div>
        {!goal && (
          <fieldset className={styles.fieldset}>
            <legend>First measure (optional)</legend>
            <div className={styles.three}>
              <label className="field">
                What to count
                <input className="input" name="mTitle" maxLength={120} placeholder="Paying clients" />
              </label>
              <label className="field">
                Target
                <input className="input" name="mTarget" type="number" min={1} step="any" placeholder="5" />
              </label>
              <label className="field">
                Unit
                <input className="input" name="mUnit" maxLength={30} placeholder="clients" />
              </label>
            </div>
          </fieldset>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          {goal &&
            (confirm ? (
              <button type="button" className="btn btn-danger" disabled={pending} onClick={() => submit(() => deleteGoal(goal.id))}>
                Delete goal, measures and steps
              </button>
            ) : (
              <button type="button" className="btn btn-ghost btn-danger" onClick={() => setConfirm(true)}>
                Delete
              </button>
            ))}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {goal ? "Save goal" : "Add goal"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}

function MeasureSheet({ goalId, measure, blocks, onClose }: { goalId: string; measure?: MeasureView; blocks: BlockOption[]; onClose: () => void }) {
  const { pending, error, submit } = useSubmit(onClose);
  const [source, setSource] = useState(measure?.source ?? "");
  const sumBlock = source.startsWith("block-sum:") ? blocks.find((b) => b.id === source.slice(10)) : null;
  return (
    <Sheet title={measure ? "Edit measure" : "Add a measure"} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const input = {
            title: String(f.get("title")),
            target: Number(f.get("target")),
            unit: String(f.get("unit") ?? ""),
            source: source || null,
          };
          submit(() => (measure ? updateMeasure(measure.id, input) : addMeasure(goalId, input)));
        }}
      >
        <label className="field">
          What to count
          <input className="input" name="title" required maxLength={120} defaultValue={measure?.title} placeholder="Applications sent" autoFocus />
        </label>
        <label className="field">
          How it updates
          <select className="input" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">I update it myself</option>
            <option value="good-days">Count my good days (80% or more ticked)</option>
            <optgroup label="Count the days I tick">
              {blocks.map((b) => (
                <option key={b.id} value={`block:${b.id}`}>
                  {b.title}
                </option>
              ))}
            </optgroup>
            {blocks.some((b) => b.unit) && (
              <optgroup label="Add up what I log">
                {blocks
                  .filter((b) => b.unit)
                  .map((b) => (
                    <option key={b.id} value={`block-sum:${b.id}`}>
                      {b.title} ({b.unit})
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
        </label>
        <div className={styles.two}>
          <label className="field">
            Target
            <input className="input" name="target" type="number" required min={0.1} step="any" defaultValue={measure?.target} placeholder="60" />
          </label>
          <label className="field">
            <span>
              Unit <small className={styles.opt}>(optional)</small>
            </span>
            <input
              key={source}
              className="input"
              name="unit"
              maxLength={30}
              defaultValue={measure?.unit || sumBlock?.unit || (source.startsWith("block:") || source === "good-days" ? "days" : "")}
              placeholder="applications"
            />
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <SheetActions>
          {measure && (
            <button type="button" className="btn btn-ghost btn-danger" disabled={pending} onClick={() => submit(() => deleteMeasure(measure.id))}>
              Delete
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {measure ? "Save measure" : "Add measure"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}
