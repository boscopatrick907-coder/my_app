import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, formatMonth, monthOf, nowIn, weekStart } from "@/lib/dates";
import { getAreaStatus, getBooks, getHabitList, getMonthPlan, getPlanBasics, minimumsByArea } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { PlanBoard } from "./plan-board";
import styles from "./plan.module.css";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <Suspense fallback={<PlanSkeleton />}>
      <PlanView />
    </Suspense>
  );
}

async function PlanView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  const basics = await getPlanBasics(user.id, today);
  const ws = weekStart(today);
  const [status, books, habits, week, month] = await Promise.all([
    getAreaStatus(user.id, today),
    getBooks(user.id),
    getHabitList(user.id),
    minimumsByArea(user.id, ws, today, basics.planStart),
    getMonthPlan(user.id, monthOf(addDays(`${monthOf(today)}-01`, -1))),
  ]);
  return (
    <PlanBoard
      monthLabel={formatMonth(monthOf(today))}
      focus={basics.focus}
      lastSentence={month?.sentence ?? ""}
      code={basics.code}
      areas={status.map((s) => {
        const w = week.get(s.id);
        return { ...s, weekPct: w && w.due ? Math.round((w.done / w.due) * 100) : null };
      })}
      books={books.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        area: b.area,
        note: b.note,
        kind: b.kind as "book" | "article" | "paper" | "talk",
        url: b.url,
        takeaway: b.takeaway,
        status: b.status as "todo" | "reading" | "done",
      }))}
      habits={habits.map((h) => ({ id: h.id, area: h.area, title: h.title, cadence: h.cadence as "day" | "week", target: h.target, auto: h.auto, linked: !!h.blockId }))}
    />
  );
}

function PlanSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your plan">
      <div className={styles.head}>
        <div className="skeleton" style={{ height: 52, width: 200 }} />
      </div>
      <div className={styles.areas}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 220, borderRadius: 20 }} />
        ))}
      </div>
    </div>
  );
}
