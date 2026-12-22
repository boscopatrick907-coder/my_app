import type { Metadata } from "next";
import Link from "next/link";
import { Donut } from "@/components/donut";
import { Mark, Motif } from "@/components/ndop";
import { AREAS } from "@/lib/areas";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "ma_app: become who you keep promising to be" },
  description: "Your timetable, eight life areas with levels you earn, your reading and your goals, woven into one daily cloth.",
};

const SAMPLE_DAY: { time: string; label: string; color: string; done: boolean }[] = [
  { time: "04:00", label: "Wake up", color: "var(--series-4)", done: true },
  { time: "04:10", label: "Read, 10 pages", color: "var(--series-3)", done: true },
  { time: "04:20", label: "Push-ups, 30", color: "var(--series-4)", done: true },
  { time: "04:30", label: "Study", color: "var(--series-3)", done: false },
];
const SAMPLE_LEVELS = ["Foundation", "Consistent", "Strong", "Mastery"];
/** The hero cloth: 42 motifs, the first 23 kept. */
const CLOTH = Array.from({ length: 42 }, (_, i) => i < 23);
const PROMISES = ["Up at 04:00", "10 pages", "30 push-ups", "Two study blocks", "An hour of code", "One real conversation", "Every franc noted", "In bed by 22:00"];
const SAMPLE_WEEK_MIN = [450, 400, 3460, 470, 300, 1020];

// Signed-in visitors never see this page: the proxy sends them to /today.
export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={`ndop-texture ${styles.tex}`} aria-hidden="true" />
        <nav className={styles.nav}>
          <span className={styles.brand}>
            <Mark size={24} />
            ma_app
          </span>
          <Link href="/sign-in" className={styles.signIn}>
            Sign in
          </Link>
        </nav>
        <div className={styles.heroGrid}>
          <div className={styles.copy}>
            <h1 className="display">
              <span style={{ "--i": 0 } as React.CSSProperties}>Become who</span>
              <span style={{ "--i": 1 } as React.CSSProperties}>you keep</span>
              <span style={{ "--i": 2 } as React.CSSProperties}>promising to be.</span>
            </h1>
            <p>
              Write who you&apos;re becoming in each area of your life, then prove it every day: your timetable from the 04:00 alarm, small daily
              minimums, levels you earn four weeks at a time, and the books and papers that shape you.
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
          <figure className={styles.cloth} aria-label="A cloth of 42 days, 23 of them kept">
            {CLOTH.map((on, i) => (
              <span key={i} className={styles.cell} style={{ "--i": i } as React.CSSProperties}>
                <Motif kind={i * 7 + Math.floor(i / 6)} on={false} />
                {on && <Motif kind={i * 7 + Math.floor(i / 6)} on className={styles.kept} />}
              </span>
            ))}
            <figcaption>Every kept day adds a motif to your cloth.</figcaption>
          </figure>
        </div>
      </header>

      <div className={styles.band} aria-hidden="true">
        <div className={styles.bandTrack}>
          {[0, 1].map((k) => (
            <span key={k} className={styles.bandRun}>
              {PROMISES.map((p) => (
                <span key={p}>{p}</span>
              ))}
            </span>
          ))}
        </div>
      </div>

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
            <h2 className="display">Levels you earn, in your own words</h2>
            <p>
              Eight areas, from body and studies to money and relationships. Each has who you&apos;re becoming and four levels. Prove a level four
              Sundays in a row and you move up. Rewrite any of it so it fits your life.
            </p>
          </div>
          <div className={`card ${styles.levelDemo}`}>
            <small>Mission and coding</small>
            <b>I build real things with AI and code, and I ship them.</b>
            <div className={styles.levelRow}>
              {SAMPLE_LEVELS.map((l, i) => (
                <span key={l} data-on={i < 2 || undefined}>
                  <Motif kind={0} on={i < 2} tone="light" />
                  {l}
                </span>
              ))}
            </div>
            <p>
              <span>Level 2, proved 3 of 4 weeks:</span> Portfolio online; comfortable with Git, JavaScript and Python
            </p>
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
          Start weaving tomorrow at 04:00
        </Link>
        <p>Free. Your plan, your words and your numbers stay in your own account.</p>
      </footer>
    </div>
  );
}
