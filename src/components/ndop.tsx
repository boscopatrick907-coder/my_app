import styles from "./ndop.module.css";

/** A single light: a ring when off, lit lime when on. Used for levels and kept days. */
export function Motif({ on, className }: { kind?: number; on: boolean; className?: string; tone?: "dark" | "light" }) {
  return <span className={`${styles.light} ${className ?? ""}`} data-on={on || undefined} aria-hidden="true" />;
}

/** One segment per timetable block, lit when done: the day as a timing bar. */
export function ClothStrip({ items, label }: { items: boolean[]; label: string }) {
  if (!items.length) return null;
  return (
    <div className={styles.strip} role="img" aria-label={label}>
      {items.map((on, i) => (
        <span key={i} className={styles.seg} data-on={on || undefined} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}

/** The brand mark: a lime disc cut by a dark stripe. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={styles.mark}>
      <circle cx="20" cy="20" r="19" fill="var(--accent)" />
      <path d="M9 31 31 9" stroke="var(--indigo-deep)" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
