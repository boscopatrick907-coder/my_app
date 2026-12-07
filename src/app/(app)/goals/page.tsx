import type { Metadata } from "next";
import { Suspense } from "react";
import { nowIn } from "@/lib/dates";
import { getGoals, getRoutine } from "@/lib/queries";
import { getTz, getUser } from "@/lib/session";
import { GoalsBoard } from "./goals-board";
import styles from "./goals.module.css";

export const metadata: Metadata = { title: "Goals" };

export default function GoalsPage() {
  return (
    <Suspense fallback={<GoalsSkeleton />}>
      <GoalsView />
    </Suspense>
  );
}

async function GoalsView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  const [goals, routine] = await Promise.all([getGoals(user.id), getRoutine(user.id)]);
  const [y, m] = today.split("-").map(Number);
  return (
    <GoalsBoard
      today={today}
      // From September on, a starter plan is for next year.
      planYear={m >= 9 ? y + 1 : y}
      blocks={routine.filter((b) => b.tracked).map((b) => ({ id: b.id, title: b.title, unit: b.unit }))}
      goals={goals.map((g) => ({
        id: g.id,
        title: g.title,
        why: g.why,
        area: g.area,
        dueDate: g.dueDate,
        measures: g.measures.map((ms) => ({
          id: ms.id,
          title: ms.title,
          value: ms.value,
          target: ms.target,
          unit: ms.unit,
          source: ms.source,
        })),
        steps: g.steps.map((s) => ({ id: s.id, title: s.title, done: s.done })),
      }))}
    />
  );
}

function GoalsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading goals">
      <div className={styles.head}>
        <div className="skeleton" style={{ height: 52, width: 180 }} />
      </div>
      <div className={styles.list}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 320, borderRadius: 20 }} />
        ))}
      </div>
    </div>
  );
}
