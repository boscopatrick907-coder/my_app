"use client";

import { useState } from "react";
import { formatDay } from "@/lib/dates";
import styles from "./charts.module.css";

type Day = { day: string; done: number; total: number; ratio: number };

/** Completion per day as columns, with a hover readout and an 80% "good day" line. */
export function DayBars({ days, today }: { days: Day[]; today: string }) {
  const [active, setActive] = useState<string | null>(null);
  const hit = days.find((d) => d.day === active) ?? days[days.length - 1];
  return (
    <figure className={styles.barsFig}>
      <div className={styles.barsHead}>
        <figcaption className={styles.figTitle}>
          Last {days.length} days
        </figcaption>
        <p className={`${styles.readout} num`} aria-live="polite">
          {hit ? (
            <>
              {hit.total ? (
                <b>{Math.round(hit.ratio * 100)}%</b>
              ) : (
                <b>Nothing planned</b>
              )}{" "}
              {hit.day === today
                ? "today"
                : formatDay(hit.day, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
              {hit.total > 0 && (
                <span>
                  {" "}
                  ({hit.done} of {hit.total})
                </span>
              )}
            </>
          ) : null}
        </p>
      </div>
      <div className={styles.bars} onMouseLeave={() => setActive(null)}>
        <div className={styles.goodLine} aria-hidden="true">
          <span>80%</span>
        </div>
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            className={styles.bar}
            data-good={d.ratio >= 0.8 || undefined}
            data-active={active === d.day || undefined}
            onMouseEnter={() => setActive(d.day)}
            onFocus={() => setActive(d.day)}
            aria-label={`${formatDay(d.day)}: ${Math.round(d.ratio * 100)}%, ${d.done} of ${d.total}`}
          >
            <i
              style={{ height: `${Math.max(d.ratio * 100, d.total ? 2 : 0)}%` }}
            />
          </button>
        ))}
      </div>
      <div className={styles.barAxis} aria-hidden="true">
        <span>
          {days[0]
            ? formatDay(days[0].day, { day: "numeric", month: "short" })
            : ""}
        </span>
        <span>Today</span>
      </div>
    </figure>
  );
}
