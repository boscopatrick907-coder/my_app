import Link from "next/link";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.page}>
      <section className={styles.sky}>
        <Link href="/" className={styles.brand}>
          ma_app
        </Link>
        <h1 className={`display ${styles.headline}`}>Own your mornings. Then your year.</h1>
        <p className={styles.lede}>Tick your timetable, track your goals, and watch the numbers move.</p>
        <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs>
            <radialGradient id="auth-sun">
              <stop offset="0" stopColor="#fff2c4" />
              <stop offset=".55" stopColor="#ffbe3d" />
              <stop offset="1" stopColor="#ff8a3d" />
            </radialGradient>
            <radialGradient id="auth-glow">
              <stop offset="0" stopColor="#ff8a3d" stopOpacity=".55" />
              <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="760" cy="230" r="230" fill="url(#auth-glow)" />
          <circle cx="760" cy="230" r="70" fill="url(#auth-sun)" />
          <path d="M0 236 C140 206 260 226 380 204 S620 184 760 214 S980 196 1100 218 S1180 212 1200 214 V300 H0Z" fill="#2a2466" />
          <path d="M0 266 C160 246 320 262 480 250 S780 238 920 258 S1120 246 1200 254 V300 H0Z" fill="#0f1230" />
        </svg>
      </section>
      <section className={styles.panel}>{children}</section>
    </div>
  );
}
