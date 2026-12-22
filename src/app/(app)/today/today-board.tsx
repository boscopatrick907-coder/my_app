"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setCheckin } from "@/app/actions";
import { IconCheck, IconChevron, IconMinus, IconPlus } from "@/components/icons";
import { ClothStrip } from "@/components/ndop";
import { area } from "@/lib/areas";
import { formatDay, formatTime } from "@/lib/dates";
import styles from "./today.module.css";

export type BoardBlock = {
  id: string;
  title: string;
  detail: string;
  area: string;
  startMin: number;
  endMin: number;
  tracked: boolean;
  unit: string | null;
  target: number | null;
  done: boolean;
  value: number | null;
};

type Patch = { id: string; done: boolean; value: number | null };

export function TodayBoard(props: {
  day: string;
  today: string;
  nowMin: number | null;
  prevDay: string;
  nextDay: string | null;
  firstName: string;
  /** Day N of the life plan, counting from the day it started. */
  dayNumber: number | null;
  blocks: BoardBlock[];
  /** Shown between the sky and the timetable. */
  top?: React.ReactNode;
  /** Shown after the timetable. */
  bottom?: React.ReactNode;
}) {
  const { day, today, nowMin, prevDay, nextDay, firstName } = props;
  const [blocks, applyPatch] = useOptimistic(props.blocks, (state, p: Patch) =>
    state.map((b) => (b.id === p.id ? { ...b, done: p.done, value: p.value } : b)),
  );
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const tracked = blocks.filter((b) => b.tracked);
  const done = tracked.filter((b) => b.done).length;
  const ratio = tracked.length ? done / tracked.length : 0;
  const isToday = day === today;

  function save(b: BoardBlock, next: Patch) {
    setError(null);
    start(async () => {
      applyPatch(next);
      const res = await setCheckin(b.id, day, next.done, next.value);
      if (!res.ok) setError(res.error);
    });
  }

  const headline =
    tracked.length === 0
      ? "Nothing to tick on this day"
      : done === tracked.length
        ? `All done${isToday ? `, ${firstName}` : ""}`
        : done === 0
          ? isToday
            ? `Good morning, ${firstName}`
            : "Nothing ticked yet"
          : `${tracked.length - done} to go`;

  return (
    <>
      <section className={styles.hero}>
        <div className={`ndop-texture ${styles.tex}`} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.skyTop}>
            <div>
              <p className={styles.date}>
                {isToday ? `Today, ${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}` : formatDay(day)}
                {props.dayNumber !== null && props.dayNumber > 0 && <span className={styles.dayNo}>Day {props.dayNumber}</span>}
              </p>
              <h1 className={`display ${styles.headline}`}>{headline}</h1>
            </div>
            <nav className={styles.dayNav} aria-label="Change day">
              <Link className={styles.dayBtn} href={`/today?d=${prevDay}`} aria-label="Previous day">
                <IconChevron dir="left" />
              </Link>
              {!isToday && (
                <Link className={styles.todayLink} href="/today">
                  Back to today
                </Link>
              )}
              {nextDay ? (
                <Link className={styles.dayBtn} href={nextDay === today ? "/today" : `/today?d=${nextDay}`} aria-label="Next day">
                  <IconChevron />
                </Link>
              ) : (
                <span className={styles.dayBtn} aria-hidden="true" data-disabled>
                  <IconChevron />
                </span>
              )}
            </nav>
          </div>
          <div className={styles.heroBottom}>
            <div className={styles.score}>
              <b className="figure">
                {done}
                <span>/{tracked.length}</span>
              </b>
              <span>{tracked.length ? `${Math.round(ratio * 100)}% of the day woven` : "Rest day"}</span>
            </div>
            <ClothStrip items={tracked.map((b) => b.done)} label={`${done} of ${tracked.length} timetable blocks ticked`} />
          </div>
        </div>
      </section>

      {error && (
        <p className={`error ${styles.err}`} role="alert">
          {error}
        </p>
      )}

      {props.top}

      <div className={styles.sectionHead}>
        <h2>Timetable</h2>
        <Link href="/routine" className="btn btn-ghost btn-sm">
          Edit
        </Link>
      </div>
      <ol className={styles.list}>
        {blocks.map((b) => {
          const a = area(b.area);
          const now = nowMin != null && nowMin >= b.startMin && nowMin < b.endMin;
          const long = b.endMin - b.startMin >= 30;
          return (
            <li
              key={b.id}
              className={styles.row}
              data-done={b.done || undefined}
              data-rest={!b.tracked || undefined}
              data-now={now || undefined}
              style={{ "--c": a.color } as React.CSSProperties}
            >
              <div className={`${styles.time} num`}>
                {formatTime(b.startMin)}
                {long && <small>to {formatTime(b.endMin)}</small>}
              </div>
              <div className={styles.body}>
                <div className={styles.title}>
                  <span className={styles.dot} aria-hidden="true" />
                  {b.title}
                  {now && <span className={styles.now}>Now</span>}
                </div>
                {b.detail && <p className={styles.detail}>{b.detail}</p>}
                {b.unit && b.tracked && (
                  <Counter block={b} onChange={(value) => save(b, { id: b.id, done: value > 0, value: value > 0 ? value : null })} />
                )}
              </div>
              {b.tracked ? (
                <button
                  type="button"
                  className="tick"
                  aria-pressed={b.done}
                  aria-label={`${b.title}: ${b.done ? "done" : "not done"}`}
                  onClick={() =>
                    save(b, {
                      id: b.id,
                      done: !b.done,
                      value: !b.done ? (b.value ?? (b.unit ? b.target : null)) : null,
                    })
                  }
                >
                  <IconCheck />
                </button>
              ) : (
                <span className={styles.restTag}>{a.name}</span>
              )}
            </li>
          );
        })}
      </ol>
      {blocks.length === 0 && (
        <div className={`card ${styles.empty}`}>
          <p>No blocks run on this day.</p>
          <Link className="btn" href="/routine">
            Edit my timetable
          </Link>
        </div>
      )}
      {props.bottom}
    </>
  );
}

function Counter({ block, onChange }: { block: BoardBlock; onChange: (v: number) => void }) {
  const value = block.value ?? 0;
  const step = (block.target ?? 10) >= 20 ? 5 : 1;
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft == null) return;
    const n = Math.max(0, Math.min(100000, Math.round(Number(draft) || 0)));
    setDraft(null);
    if (n !== value) onChange(n);
  };
  return (
    <div className={styles.counter}>
      <button type="button" className={styles.step} aria-label={`${step} ${block.unit} less`} onClick={() => onChange(Math.max(0, value - step))} disabled={value === 0}>
        <IconMinus />
      </button>
      <input
        className={`${styles.count} num`}
        inputMode="numeric"
        aria-label={`${block.title}: ${block.unit}`}
        placeholder={String(block.target ?? 0)}
        value={draft ?? (value || "")}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
      />
      <button type="button" className={styles.step} aria-label={`${step} ${block.unit} more`} onClick={() => onChange(value + step)}>
        <IconPlus />
      </button>
      <span className={styles.unit}>
        {block.unit}
        {block.target ? ` (target ${block.target})` : ""}
      </span>
    </div>
  );
}
