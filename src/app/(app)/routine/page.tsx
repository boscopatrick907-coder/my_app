import type { Metadata } from "next";
import { Suspense } from "react";
import { nowIn, weekdayIndex } from "@/lib/dates";
import { getRoutine } from "@/lib/queries";
import { getTz, getUser } from "@/lib/session";
import { RoutineBoard } from "./routine-board";
import styles from "./routine.module.css";

export const metadata: Metadata = { title: "Timetable" };

export default function RoutinePage() {
  return (
    <Suspense fallback={<RoutineSkeleton />}>
      <RoutineView />
    </Suspense>
  );
}

async function RoutineView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const routine = await getRoutine(user.id);
  return (
    <RoutineBoard
      todayIndex={weekdayIndex(nowIn(tz).day)}
      blocks={routine.map((b) => ({
        id: b.id,
        title: b.title,
        detail: b.detail,
        area: b.area,
        startMin: b.startMin,
        endMin: b.endMin,
        days: b.days,
        tracked: b.tracked,
        focus: b.focus,
        unit: b.unit,
        target: b.target,
      }))}
    />
  );
}

function RoutineSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading timetable">
      <div className={styles.head}>
        <div className="skeleton" style={{ height: 52, width: 220 }} />
      </div>
      <div className="skeleton" style={{ height: 44, marginBottom: 16 }} />
      <div className="skeleton" style={{ height: 520, borderRadius: 20 }} />
    </div>
  );
}
