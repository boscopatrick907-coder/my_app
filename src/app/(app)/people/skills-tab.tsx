import Link from "next/link";
import { SKILLS } from "@/lib/people";
import styles from "./people.module.css";

export function SkillsTab() {
  return (
    <div className={styles.tab}>
      <p className={styles.note}>
        Short and practical. Use one idea at a time in real conversations: the
        confidence challenges are where you practise. The books on
        communication, charisma and relationships are in your{" "}
        <Link href="/mind#library">Mind library</Link>.
      </p>
      {SKILLS.map((s) => (
        <section
          key={s.id}
          className={styles.skill}
          aria-labelledby={`sk-${s.id}`}
        >
          <h2 id={`sk-${s.id}`}>{s.title}</h2>
          <dl>
            {s.points.map((p) => (
              <div key={p.head}>
                <dt>{p.head}</dt>
                <dd>{p.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
