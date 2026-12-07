import type { Metadata } from "next";
import Link from "next/link";
import { Donut } from "@/components/donut";
import { AREAS } from "@/lib/areas";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "ma_app: own your mornings, then your year" },
  description: "Tick your timetable each day, set goals that measure themselves, and see where your week goes.",
};

const SAMPLE_DAY: { time: string; label: string; color: string; done: boolean }[] = [
  { time: "04:00", label: "Wake up", color: "var(--series-4)", done: true },
  { time: "04:10", label: "Read, 10 pages", color: "var(--series-3)", done: true },
  { time: "04:20", label: "Push-ups, 30", color: "var(--series-4)", done: true },
  { time: "04:30", label: "Study", color: "var(--series-3)", done: false },
];
const SAMPLE_GOAL: { label: string; value: number; target: number }[] = [
  { label: "Applications sent", value: 24, target: 60 },
  { label: "Interviews", value: 2, target: 5 },
];
const SAMPLE_WEEK_MIN = [450, 400, 3460, 470, 300, 1020];

// Signed-in visitors never see this page: the proxy sends them to /today.
export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <svg className={styles.art} viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs>
            <radialGradient id="ld-sun">
              <stop offset="0" stopColor="#fff3c9" />
              <stop offset=".55" stopColor="#ffc13d" />
              <stop offset="1" stopColor="#ff8a3d" />
            </radialGradient>
            <radialGradient id="ld-glow">
              <stop offset="0" stopColor="#ff9d4d" stopOpacity=".6" />
              <stop offset="1" stopColor="#ff9d4d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className={styles.sun}>
            <circle cx="700" cy="520" r="300" fill="url(#ld-glow)" />
            <circle cx="700" cy="520" r="84" fill="url(#ld-sun)" />
          </g>
          <path d="M0 520 C160 486 300 508 440 482 S700 460 860 494 S1080 474 1200 498 V600 H0Z" fill="#2c2568" />
          <path d="M0 560 C180 540 360 556 540 544 S860 530 1020 552 S1160 542 1200 548 V600 H0Z" fill="#0f1230" />
        </svg>
        <nav className={styles.nav}>
          <span className={styles.brand}>
            <i aria-hidden="true" />
            ma_app
          </span>
          <Link href="/sign-in" className={styles.signIn}>
            Sign in
          </Link>
        </nav>
        <div className={styles.copy}>
          <h1 className="display">Own your mornings. Then your year.</h1>
          <p>
            ma_app holds your timetable, from the 04:00 alarm to lights out at 22:00. Tick each block as you do it, and your goals and charts
            update on their own.
          </p>
          <div className={styles.ctas}>
            <Link href="/sign-up" className={`btn ${styles.primary}`}>
              Create my account
            </Link>
            <Link href="/sign-in" className={`btn ${styles.ghost}`}>
              I have an account
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.feature}>
          <div className={styles.text}>
            <h2 className="display">A day you can tick</h2>
            <p>Every block of your timetable, in order, with the one happening now marked. Tick it when it&apos;s done, and log pages or push-ups as you go.</p>
          </div>
          <ol className={`card ${styles.mini}`} aria-label="Example morning">
            {SAMPLE_DAY.map((b) => (
              <li key={b.time} style={{ "--c": b.color } as React.CSSProperties}>
                <span className="num">{b.time}</span>
                <b>{b.label}</b>
                <span className={`tick ${styles.tick}`} data-on={b.done || undefined} role="img" aria-label={b.done ? "Done" : "Not done yet"}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.feature}>
          <div className={styles.text}>
            <h2 className="display">Goals that measure themselves</h2>
            <p>
              Link a goal to your timetable: study sessions, pages read and good days count up from your ticks. Clients signed or applications sent,
              you update in one tap.
            </p>
          </div>
          <div className={`card ${styles.goalDemo}`}>
            <small>Example goal</small>
            <b className="display">Land a remote internship</b>
            {SAMPLE_GOAL.map((m) => (
              <div key={m.label} className={styles.measure}>
                <span>
                  {m.label}
                  <em className="num">
                    {m.value} / {m.target}
                  </em>
                </span>
                <div>
                  <i style={{ width: `${(m.value / m.target) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.feature}>
          <div className={styles.text}>
            <h2 className="display">See where the week goes</h2>
            <p>Your dashboard splits planned hours and real effort by area, counts your run of good days, and maps the last twelve weeks.</p>
          </div>
          <div className={`card ${styles.chartDemo}`}>
            <Donut
              title="Example week"
              slices={AREAS.map((a, i) => ({
                key: a.id,
                label: a.name,
                value: SAMPLE_WEEK_MIN[i],
                color: a.color,
                display: `${Math.round(SAMPLE_WEEK_MIN[i] / 6) / 10} h`,
              }))}
              centerValue={`${Math.round(SAMPLE_WEEK_MIN.reduce((a, v) => a + v, 0) / 60)} h`}
              centerLabel="planned a week"
            />
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <Link href="/sign-up" className="btn btn-primary">
          Start tomorrow at 04:00
        </Link>
        <p>Free. Your timetable and goals stay in your own account.</p>
      </footer>
    </div>
  );
}
