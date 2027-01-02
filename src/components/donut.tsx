"use client";

import { useId, useState } from "react";
import styles from "./charts.module.css";

export type Slice = {
  key: string;
  label: string;
  value: number;
  color: string;
  display?: string;
};

const TAU = Math.PI * 2;

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (a: number) =>
    [cx + r * Math.sin(a), cy - r * Math.cos(a)]
      .map((v) => v.toFixed(2))
      .join(" ");
  return `M ${p(a0)} A ${r} ${r} 0 ${large} 1 ${p(a1)}`;
}

/**
 * Donut chart with a legend that doubles as the data table.
 * Hovering or focusing a slice (or its legend row) shows it in the centre.
 */
export function Donut({
  title,
  slices,
  centerValue,
  centerLabel,
  emptyText = "No data yet",
}: {
  title: string;
  slices: Slice[];
  centerValue: string;
  centerLabel: string;
  emptyText?: string;
}) {
  const id = useId();
  const [active, setActive] = useState<string | null>(null);
  const visible = slices.filter((s) => s.value > 0);
  const total = visible.reduce((a, s) => a + s.value, 0);
  const size = 200;
  const c = size / 2;
  const r = 78;
  const stroke = 26;
  const gap = visible.length > 1 ? 0.035 : 0;

  const arcs = visible.map((s, i) => {
    const before = visible.slice(0, i).reduce((acc, x) => acc + x.value, 0);
    const a = (before / total) * TAU;
    const span = (s.value / total) * TAU;
    return {
      ...s,
      a0: a + gap / 2,
      a1: a + span - gap / 2,
      share: s.value / total,
    };
  });
  const hit = arcs.find((s) => s.key === active);

  return (
    <figure className={styles.donutFig} aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className={styles.figTitle}>
        {title}
      </figcaption>
      <div className={styles.donutWrap}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className={styles.donut}
          role="img"
          aria-label={`${title}: ${slices.map((s) => `${s.label} ${s.display ?? s.value}`).join(", ")}`}
        >
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke="var(--empty)"
            strokeWidth={stroke}
          />
          {total > 0 &&
            arcs.map((s) =>
              s.a1 - s.a0 >= TAU - 0.001 ? (
                <circle
                  key={s.key}
                  cx={c}
                  cy={c}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                />
              ) : (
                <path
                  key={s.key}
                  d={arc(c, c, r, s.a0, Math.max(s.a1, s.a0 + 0.001))}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={active === s.key ? stroke + 8 : stroke}
                  strokeLinecap="butt"
                  opacity={active && active !== s.key ? 0.35 : 1}
                  onMouseEnter={() => setActive(s.key)}
                  onMouseLeave={() => setActive(null)}
                  style={{
                    transition: "opacity .15s, stroke-width .15s",
                    cursor: "default",
                  }}
                />
              ),
            )}
        </svg>
        <div className={styles.center} aria-hidden="true">
          {hit ? (
            <>
              <b className="display num">{Math.round(hit.share * 100)}%</b>
              <span>{hit.label}</span>
            </>
          ) : total > 0 ? (
            <>
              <b className="display num">{centerValue}</b>
              <span>{centerLabel}</span>
            </>
          ) : (
            <span>{emptyText}</span>
          )}
        </div>
      </div>
      <ul className={styles.legend}>
        {slices.map((s) => (
          <li
            key={s.key}
            tabIndex={s.value > 0 ? 0 : -1}
            onMouseEnter={() => s.value > 0 && setActive(s.key)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => s.value > 0 && setActive(s.key)}
            onBlur={() => setActive(null)}
            data-active={active === s.key || undefined}
            data-zero={s.value === 0 || undefined}
          >
            <i style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <b className="num">{s.display ?? s.value}</b>
          </li>
        ))}
      </ul>
    </figure>
  );
}
