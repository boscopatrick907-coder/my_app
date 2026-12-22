"use client";

import Link from "next/link";
import { useState } from "react";
import { levelUp, saveMonthPlan, saveWeekReview } from "@/app/plan-actions";
import { IconChevron } from "@/components/icons";
import { LEVELS, LIFE_AREAS, WEEKS_TO_LEVEL_UP, lifeArea } from "@/lib/plan";
import { useSubmit } from "@/lib/use-submit";
import styles from "./review.module.css";

type AreaView = { id: string; level: number; criteria: string[]; identity: string; canLevelUp: boolean; metInARow: number; minPct: number | null };
type Review = {
  scores: Record<string, { score: number; met: boolean }>;
  prev: Record<string, number>;
  extraArea: string | null;
  extraAction: string;
  plan: string;
  done: boolean;
};

export function ReviewBoard(props: {
  week: string;
  weekLabel: string;
  prevWeek: string;
  nextWeek: string | null;
  focus: string[];
  review: Review;
  areas: AreaView[];
  history: { weeks: { week: string; label: string }[]; scores: Record<string, (number | null)[]> };
  month: { month: string; label: string; lastSunday: boolean; focus: string[]; sentence: string };
}) {
  return (
    <>
      <header className={styles.head}>
        <div>
          <Link href="/plan" className={styles.back}>
            <IconChevron dir="left" width={16} height={16} />
            My plan
          </Link>
          <h1 className="display">Weekly review</h1>
          <p>Fifteen minutes every Sunday. Be honest: the scores are only for you.</p>
        </div>
        <nav className={styles.weekNav} aria-label="Week">
          <Link href={`/plan/review?w=${props.prevWeek}`} className="icon-btn" aria-label="Previous week">
            <IconChevron dir="left" />
          </Link>
          <b className="num">{props.weekLabel}</b>
          {props.nextWeek ? (
            <Link href={`/plan/review?w=${props.nextWeek}`} className="icon-btn" aria-label="Next week">
              <IconChevron />
            </Link>
          ) : (
            <span className="icon-btn" aria-hidden="true" data-disabled>
              <IconChevron />
            </span>
          )}
        </nav>
      </header>

      <WeekForm {...props} />
      <History {...props.history} />
      <MonthCheck areas={props.areas} month={props.month} />
    </>
  );
}

/* ---------- the weekly form ---------- */

function WeekForm({ week, review, areas, focus }: { week: string; review: Review; areas: AreaView[]; focus: string[] }) {
  const [scores, setScores] = useState<Record<string, number | undefined>>(
    Object.fromEntries(LIFE_AREAS.map((a) => [a.id, review.scores[a.id]?.score])),
  );
  const [met, setMet] = useState<Record<string, boolean>>(Object.fromEntries(LIFE_AREAS.map((a) => [a.id, review.scores[a.id]?.met ?? false])));
  const [extraArea, setExtraArea] = useState<string | null>(review.extraArea);
  const [saved, setSaved] = useState(false);
  const { pending, error, submit } = useSubmit(() => setSaved(true));

  const scored = LIFE_AREAS.filter((a) => scores[a.id] !== undefined);
  const lowest = scored.length
    ? scored.reduce((lo, a) => ((scores[a.id] ?? 11) < (scores[lo.id] ?? 11) ? a : lo), scored[0]).id
    : null;
  const extra = extraArea ?? lowest;
  const missing = LIFE_AREAS.length - scored.length;

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        const f = new FormData(e.currentTarget);
        submit(() =>
          saveWeekReview(week, {
            scores: LIFE_AREAS.map((a) => ({ area: a.id, score: scores[a.id] ?? 0, met: met[a.id] })),
            extraArea: extra,
            extraAction: String(f.get("extraAction")),
            plan: String(f.get("plan")),
          }),
        );
      }}
    >
      <section aria-labelledby="score-title">
        <h2 id="score-title" className={styles.step}>
          Score each area from 1 to 10
        </h2>
        <ul className={styles.scoreList}>
          {LIFE_AREAS.map((a) => {
            const st = areas.find((x) => x.id === a.id)!;
            const prev = review.prev[a.id];
            return (
              <li key={a.id} className={styles.scoreRow} data-lowest={extra === a.id || undefined}>
                <div className={styles.scoreHead}>
                  <h3>
                    {a.name}
                    {focus.includes(a.id) && <span className={styles.focusTag}>Focus</span>}
                  </h3>
                  <small>
                    {st.minPct === null ? "No daily minimums due" : `Daily minimums: ${st.minPct}%`}
                    {prev !== undefined && `, last week ${prev}`}
                  </small>
                </div>
                <div className={styles.scale} role="radiogroup" aria-label={`${a.name} score`}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={scores[a.id] === n}
                      aria-label={String(n)}
                      data-under={scores[a.id] !== undefined && n <= scores[a.id]! ? "" : undefined}
                      onClick={() => {
                        setSaved(false);
                        setScores((s) => ({ ...s, [a.id]: n }));
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <label className={styles.met}>
                  <input
                    type="checkbox"
                    checked={met[a.id]}
                    onChange={(e) => {
                      setSaved(false);
                      setMet((m) => ({ ...m, [a.id]: e.target.checked }));
                    }}
                  />
                  <span>
                    I proved level {st.level} this week: <b>{st.criteria[st.level - 1]}</b>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={`card ${styles.extra}`} aria-labelledby="extra-title">
        <h2 id="extra-title" className={styles.step}>
          Give the lowest area one extra action
        </h2>
        {extra ? (
          <>
            <label className="field">
              Area
              <select className="input" value={extra} onChange={(e) => setExtraArea(e.target.value)}>
                {LIFE_AREAS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.id === lowest ? " (lowest)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              One extra action this week
              <input
                className="input"
                name="extraAction"
                maxLength={200}
                defaultValue={review.extraAction}
                placeholder={`Something small for ${lifeArea(extra).name.toLowerCase()}`}
              />
            </label>
          </>
        ) : (
          <p className={styles.muted}>Score the areas first: the lowest one is picked for you.</p>
        )}
        <label className="field">
          Plan the week: tests, deadlines, top tasks
          <textarea className="input" name="plan" rows={4} maxLength={2000} defaultValue={review.plan} />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className={styles.saveRow}>
          <span className={styles.muted} aria-live="polite">
            {saved ? "Review saved. The extra action shows on Today the week after." : missing ? `${missing} area${missing > 1 ? "s" : ""} left to score` : ""}
          </span>
          <button type="submit" className="btn btn-primary" disabled={pending || missing > 0}>
            {pending ? "Saving…" : review.done ? "Update review" : "Save review"}
          </button>
        </div>
      </section>
    </form>
  );
}

/* ---------- score history: one hue, darker = higher ---------- */

function History({ weeks, scores }: { weeks: { week: string; label: string }[]; scores: Record<string, (number | null)[]> }) {
  const any = Object.values(scores).some((r) => r.some((v) => v !== null));
  return (
    <section className={`card ${styles.history}`} aria-labelledby="hist-title">
      <h2 id="hist-title">Scores, last 8 weeks</h2>
      {any ? (
        <div className={styles.tableWrap}>
          <table className={styles.heat}>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Area</span>
                </th>
                {weeks.map((w) => (
                  <th key={w.week} scope="col">
                    {w.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LIFE_AREAS.map((a) => (
                <tr key={a.id}>
                  <th scope="row">{a.name}</th>
                  {scores[a.id].map((v, i) => (
                    <td key={i} title={v === null ? `${a.name}, week of ${weeks[i].label}: not scored` : `${a.name}, week of ${weeks[i].label}: ${v} / 10`}>
                      {v === null ? (
                        <span className={styles.none} aria-label="not scored" />
                      ) : (
                        <span className={styles.cell} style={{ "--v": v } as React.CSSProperties} data-dark={v >= 6 || undefined}>
                          {v}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.muted}>Your scores will build up here, one column per Sunday.</p>
      )}
    </section>
  );
}

/* ---------- last Sunday of the month ---------- */

function MonthCheck({ areas, month }: { areas: AreaView[]; month: { month: string; label: string; lastSunday: boolean; focus: string[]; sentence: string } }) {
  const [focus, setFocus] = useState<string[]>(month.focus);
  const [saved, setSaved] = useState(false);
  const { pending, error, submit } = useSubmit(() => setSaved(true));
  const lvl = useSubmit();
  const ready = areas.filter((a) => a.canLevelUp);
  const toggle = (id: string) => {
    setSaved(false);
    setFocus((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length >= 2 ? [f[1], id] : [...f, id]));
  };
  return (
    <section className={styles.month} aria-labelledby="month-title" data-due={month.lastSunday || undefined}>
      <h2 id="month-title">{month.lastSunday ? `End of the month: set up ${month.label}` : `Monthly check for ${month.label}`}</h2>
      <p className={styles.monthNote}>
        {month.lastSunday
          ? "On the last Sunday, take 30 minutes: move up the areas that earned it, pick two focus areas, and write one sentence."
          : "Do this properly on the last Sunday of the month. You can adjust it any time."}
      </p>

      <div className={styles.monthGrid}>
        <div className={styles.monthPart}>
          <h3>Levels</h3>
          {ready.length ? (
            <ul className={styles.ready}>
              {ready.map((a) => (
                <li key={a.id}>
                  <span>
                    <b>{lifeArea(a.id).name}</b> proved level {a.level} for {a.metInARow} weeks in a row
                  </span>
                  <button type="button" className="btn btn-primary btn-sm" disabled={lvl.pending} onClick={() => lvl.submit(() => levelUp(a.id))}>
                    Move up to {LEVELS[a.level].name}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>
              No area has met its level {WEEKS_TO_LEVEL_UP} weeks in a row yet. Tick &ldquo;I proved level&rdquo; honestly each Sunday and it will show here.
            </p>
          )}
          {lvl.error && (
            <p className="error" role="alert">
              {lvl.error}
            </p>
          )}
        </div>

        <form
          className={styles.monthPart}
          onSubmit={(e) => {
            e.preventDefault();
            setSaved(false);
            const sentence = String(new FormData(e.currentTarget).get("sentence"));
            submit(() => saveMonthPlan(month.month, { focus, sentence }));
          }}
        >
          <h3>Two focus areas for {month.label}</h3>
          <div className={styles.chips} role="group" aria-label="Focus areas">
            {LIFE_AREAS.map((a) => (
              <button key={a.id} type="button" aria-pressed={focus.includes(a.id)} onClick={() => toggle(a.id)}>
                {a.name}
              </button>
            ))}
          </div>
          <label className="field">
            One sentence: who were you a month ago, and who are you now?
            <textarea className="input" name="sentence" rows={3} maxLength={400} defaultValue={month.sentence} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className={styles.saveRow}>
            <span className={styles.muted} aria-live="polite">
              {saved ? "Saved." : focus.length < 2 ? "Pick two areas." : ""}
            </span>
            <button type="submit" className="btn" disabled={pending}>
              {pending ? "Saving…" : `Save ${month.label}`}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
