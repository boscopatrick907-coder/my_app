import styles from "./horizon.module.css";

/** Dawn sky whose sun rises with `ratio` (0–1). The page's one big picture. */
export function Horizon({ ratio, children }: { ratio: number; children?: React.ReactNode }) {
  const r = Math.max(0, Math.min(1, ratio));
  const sunY = 250 - r * 190;
  const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * r)).join(",")})`;
  const top = mix([20, 23, 58], [70, 120, 210]);
  const mid = mix([52, 40, 110], [240, 150, 110]);
  const low = mix([120, 66, 120], [255, 206, 140]);
  return (
    <section className={styles.sky} style={{ "--top": top, "--mid": mid, "--low": low } as React.CSSProperties}>
      <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={styles.art}>
        <defs>
          <radialGradient id="hz-sun">
            <stop offset="0" stopColor="#fff3c9" />
            <stop offset=".55" stopColor="#ffc13d" />
            <stop offset="1" stopColor="#ff8a3d" />
          </radialGradient>
          <radialGradient id="hz-glow">
            <stop offset="0" stopColor="#ffcf6b" stopOpacity=".6" />
            <stop offset="1" stopColor="#ffcf6b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className={styles.stars} style={{ opacity: Math.max(0, 1 - r * 1.6) }}>
          {STARS.map(([x, y, s], i) => (
            <circle key={i} cx={x} cy={y} r={s} fill="#fff" />
          ))}
        </g>
        <g className={styles.sun} style={{ transform: `translateY(${sunY - 250}px)` }}>
          <circle cx="760" cy="250" r="200" fill="url(#hz-glow)" />
          <circle cx="760" cy="250" r="62" fill="url(#hz-sun)" />
        </g>
        <path d="M0 238 C140 210 260 228 380 206 S620 186 760 216 S980 198 1100 220 S1180 214 1200 216 V300 H0Z" fill="#2c2568" opacity=".9" />
        <path d="M0 266 C160 246 320 262 480 250 S780 238 920 258 S1120 246 1200 254 V300 H0Z" fill="#0f1230" />
      </svg>
      <div className={styles.content}>{children}</div>
    </section>
  );
}

// Fixed, seeded star field so server and client render the same sky.
const STARS: [number, number, number][] = (() => {
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 54 }, () => [Math.round(rnd() * 1200), Math.round(rnd() * 170), +(rnd() * 1.3 + 0.5).toFixed(1)]);
})();
