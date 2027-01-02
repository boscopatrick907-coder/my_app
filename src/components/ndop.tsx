import styles from "./ndop.module.css";

/** The four ndop motifs used for days and blocks: lozenge, ring, star, ladder. */
export function Motif({
  kind,
  on,
  className,
  tone = "dark",
}: {
  kind: number;
  on: boolean;
  className?: string;
  tone?: "dark" | "light";
}) {
  const k = ((kind % 4) + 4) % 4;
  return (
    <svg
      viewBox="0 0 40 40"
      className={`${styles.motif} ${className ?? ""}`}
      data-on={on || undefined}
      data-tone={tone}
      aria-hidden="true"
    >
      {k === 0 && (
        <>
          <path className={styles.shape} d="M20 3 37 20 20 37 3 20Z" />
          <path className={styles.inner} d="M20 13 27 20 20 27 13 20Z" />
        </>
      )}
      {k === 1 && (
        <>
          <circle className={styles.shape} cx="20" cy="20" r="16" />
          <circle className={styles.inner} cx="20" cy="20" r="6" />
        </>
      )}
      {k === 2 && (
        <>
          <path
            className={styles.shape}
            d="M20 4 25 15 36 20 25 25 20 36 15 25 4 20 15 15Z"
          />
          <circle className={styles.inner} cx="20" cy="20" r="3.5" />
        </>
      )}
      {k === 3 && (
        <>
          <rect
            className={styles.shape}
            x="6"
            y="6"
            width="28"
            height="28"
            rx="3"
          />
          <path className={styles.inner} d="M6 14h28M6 20h28M6 26h28" />
        </>
      )}
    </svg>
  );
}

/** One motif per item; filled white on cloth (indigo on a card) when done. The day's cloth. */
export function ClothStrip({
  items,
  label,
}: {
  items: boolean[];
  label: string;
}) {
  if (!items.length) return null;
  return (
    <div
      className={styles.strip}
      role="img"
      aria-label={label}
      style={{ "--n": items.length } as React.CSSProperties}
    >
      {items.map((on, i) => (
        <Motif key={i} kind={i} on={on} />
      ))}
    </div>
  );
}

/** The brand mark: an indigo-dyed lozenge, open at the heart; takes the text colour. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={styles.mark}
    >
      <path
        d="M20 2 38 20 20 38 2 20Z M20 12 12 20 20 28 28 20Z"
        fill="currentColor"
        fillRule="evenodd"
      />
      <circle cx="20" cy="20" r="2.6" fill="currentColor" />
    </svg>
  );
}
