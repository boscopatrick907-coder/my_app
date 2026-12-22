"use client";

import { useState, useTransition } from "react";
import { createBlock, deleteBlock, updateBlock, type ActionResult } from "@/app/actions";
import { IconPencil, IconPlus } from "@/components/icons";
import { Sheet, SheetActions } from "@/components/sheet";
import { AREAS, area } from "@/lib/areas";
import { ALL_WEEKDAYS, DAY_NAMES, EVERY_DAY, WEEKEND, describeDays, formatTime } from "@/lib/dates";
import styles from "./routine.module.css";

export type Block = {
  id: string;
  title: string;
  detail: string;
  area: string;
  startMin: number;
  endMin: number;
  days: number;
  tracked: boolean;
  focus: boolean;
  unit: string | null;
  target: number | null;
};

const hours = (min: number) => {
  const h = min / 60;
  return h < 1 ? `${min} min` : `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
};

export function RoutineBoard({ blocks, todayIndex }: { blocks: Block[]; todayIndex: number }) {
  const [day, setDay] = useState<number | null>(todayIndex);
  const [editing, setEditing] = useState<{ block?: Block } | null>(null);
  const shown = day == null ? blocks : blocks.filter((b) => b.days & (1 << day));
  const tracked = shown.filter((b) => b.tracked).length;
  const planned = shown.reduce((a, b) => a + b.endMin - b.startMin, 0);

  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 className="display">Timetable</h1>
          <p>Your week, block by block. Ticked blocks show up on Today.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
          <IconPlus width={18} height={18} />
          Add a block
        </button>
      </header>

      <div className={styles.days} role="group" aria-label="Show day">
        {DAY_NAMES.map((d, i) => (
          <button key={d} type="button" aria-pressed={day === i} onClick={() => setDay(i)} data-today={i === todayIndex || undefined}>
            {d}
          </button>
        ))}
        <button type="button" aria-pressed={day == null} onClick={() => setDay(null)}>
          All
        </button>
      </div>

      <section className={`card ${styles.sheetCard}`} aria-label={day == null ? "Every block" : `${DAY_NAMES[day]} blocks`}>
        <p className={`${styles.summary} num`}>
          {shown.length === 0
            ? day == null
              ? "No blocks yet."
              : `Nothing planned on ${DAY_NAMES[day]}.`
            : `${shown.length} blocks, ${tracked} to tick, ${hours(planned)} planned`}
        </p>
        {shown.length > 0 && (
          <ol className={styles.list}>
            {shown.map((b) => {
              const a = area(b.area);
              return (
                <li key={b.id} className={styles.row} style={{ "--c": a.color } as React.CSSProperties} data-rest={!b.tracked || undefined}>
                  <div className={`${styles.time} num`}>
                    {formatTime(b.startMin)}
                    <small>{formatTime(b.endMin)}</small>
                  </div>
                  <span className={styles.rail} aria-hidden="true" />
                  <div className={styles.body}>
                    <button type="button" className={styles.title} onClick={() => setEditing({ block: b })}>
                      {b.title}
                    </button>
                    {b.detail && <p className={styles.detail}>{b.detail}</p>}
                    <p className={styles.tags}>
                      <span className={styles.area}>{a.name}</span>
                      <span>{describeDays(b.days)}</span>
                      {b.focus && <span className={styles.focusTag}>Focus</span>}
                      {!b.tracked ? <span>Not ticked</span> : b.unit && <span>Logs {b.unit}{b.target ? ` (target ${b.target})` : ""}</span>}
                    </p>
                  </div>
                  <button type="button" className="icon-btn" aria-label={`Edit ${b.title}`} onClick={() => setEditing({ block: b })}>
                    <IconPencil />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {shown.length === 0 && (
          <button type="button" className="btn" onClick={() => setEditing({})}>
            Add a block
          </button>
        )}
      </section>

      {editing && <BlockSheet block={editing.block} defaultDay={day} onClose={() => setEditing(null)} />}
    </>
  );
}

function BlockSheet({ block, defaultDay, onClose }: { block?: Block; defaultDay: number | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(block?.days ?? (defaultDay == null ? ALL_WEEKDAYS : 1 << defaultDay));
  const [tracked, setTracked] = useState(block?.tracked ?? true);
  const [focus, setFocus] = useState(block?.focus ?? false);
  const [logs, setLogs] = useState(!!block?.unit);
  const [confirm, setConfirm] = useState(false);

  const submit = (fn: () => Promise<ActionResult>) => {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) onClose();
      else setError(res.error);
    });
  };

  return (
    <Sheet title={block ? "Edit block" : "New block"} onClose={onClose}>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const target = String(f.get("target") ?? "");
          const input = {
            title: String(f.get("title")),
            detail: String(f.get("detail") ?? ""),
            area: String(f.get("area")),
            start: String(f.get("start")),
            end: String(f.get("end")),
            days,
            tracked,
            focus,
            unit: tracked && logs ? String(f.get("unit") ?? "") : "",
            target: tracked && logs && target ? Math.round(Number(target)) : null,
          };
          submit(() => (block ? updateBlock(block.id, input) : createBlock(input)));
        }}
      >
        <label className="field">
          Name
          <input className="input" name="title" required maxLength={80} defaultValue={block?.title} placeholder="AI project" autoFocus />
        </label>
        <label className="field">
          <span>
            Details <small className={styles.opt}>(optional)</small>
          </span>
          <input className="input" name="detail" maxLength={200} defaultValue={block?.detail} placeholder="One lesson, then build" />
        </label>
        <div className={styles.three}>
          <label className="field">
            Starts
            <input className="input" type="time" name="start" required defaultValue={block ? formatTime(block.startMin) : "18:30"} />
          </label>
          <label className="field">
            Ends
            <input className="input" type="time" name="end" required defaultValue={block ? formatTime(block.endMin) : "19:30"} />
          </label>
          <label className="field">
            Area
            <select className="input" name="area" defaultValue={block?.area ?? "ai"}>
              {AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className={styles.fieldset}>
          <legend>Days</legend>
          <div className={styles.dayPick}>
            {DAY_NAMES.map((d, i) => (
              <button key={d} type="button" aria-pressed={(days & (1 << i)) !== 0} onClick={() => setDays(days ^ (1 << i))}>
                {d}
              </button>
            ))}
          </div>
          <div className={styles.presets}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDays(ALL_WEEKDAYS)}>
              Weekdays
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDays(WEEKEND)}>
              Weekend
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDays(EVERY_DAY)}>
              Every day
            </button>
          </div>
        </fieldset>

        <label className={styles.check}>
          <input type="checkbox" checked={tracked} onChange={(e) => setTracked(e.target.checked)} />
          <span>
            <b>Tick it off each day</b>
            <small>Leave off for things like meals and getting ready.</small>
          </span>
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={focus} onChange={(e) => setFocus(e.target.checked)} />
          <span>
            <b>Focus time</b>
            <small>The ma_app Android app blocks your distracting apps during this block.</small>
          </span>
        </label>
        {tracked && (
          <label className={styles.check}>
            <input type="checkbox" checked={logs} onChange={(e) => setLogs(e.target.checked)} />
            <span>
              <b>Log a number too</b>
              <small>Pages, push-ups, emails sent…</small>
            </span>
          </label>
        )}
        {tracked && logs && (
          <div className={styles.two}>
            <label className="field">
              Unit
              <input className="input" name="unit" required maxLength={20} defaultValue={block?.unit ?? ""} placeholder="pages" />
            </label>
            <label className="field">
              <span>
                Daily target <small className={styles.opt}>(optional)</small>
              </span>
              <input className="input" name="target" type="number" min={1} max={100000} defaultValue={block?.target ?? ""} placeholder="10" />
            </label>
          </div>
        )}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {confirm && block && (
          <p className={styles.warn}>
            Deleting removes its ticks. Goal measures that count it switch to numbers you update yourself.
          </p>
        )}
        <SheetActions>
          {block &&
            (confirm ? (
              <button type="button" className="btn btn-danger" disabled={pending} onClick={() => submit(() => deleteBlock(block.id))}>
                Delete block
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
            {block ? "Save block" : "Add block"}
          </button>
        </SheetActions>
      </form>
    </Sheet>
  );
}
