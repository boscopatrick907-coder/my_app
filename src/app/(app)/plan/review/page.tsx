import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, addMonths, formatDay, formatMonth, inLastWeekOfMonth, isDay, monthOf, nowIn, weekStart, weekdayIndex } from "@/lib/dates";
import { LIFE_AREA_IDS } from "@/lib/plan";
import { getAreaStatus, getMonthPlan, getPlanBasics, getScoreHistory, getWeekReview, minimumsByArea } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { ReviewBoard } from "./review-board";

export const metadata: Metadata = { title: "Weekly review" };

export default function ReviewPage({ searchParams }: PageProps<"/plan/review">) {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 480, marginTop: 28, borderRadius: 20 }} aria-label="Loading the review" />}>
      <ReviewView searchParams={searchParams} />
    </Suspense>
  );
}

async function ReviewView({ searchParams }: { searchParams: PageProps<"/plan/review">["searchParams"] }) {
  const [user, tz, sp] = await Promise.all([getUser(), getTz(), searchParams]);
  const today = nowIn(tz).day;
  const basics = await getPlanBasics(user.id, today);
  const thisWeek = weekStart(today);

  let week: string;
  if (typeof sp.w === "string" && isDay(sp.w) && weekStart(sp.w) === sp.w && sp.w <= thisWeek) week = sp.w;
  else if (weekdayIndex(today) === 6) week = thisWeek;
  else week = (await getWeekReview(user.id, addDays(thisWeek, -7))).done ? thisWeek : addDays(thisWeek, -7);

  const end = addDays(week, 6) < today ? addDays(week, 6) : today;
  const month = inLastWeekOfMonth(today) ? addMonths(monthOf(today), 1) : monthOf(today);
  const [review, status, mins, history, monthPlan] = await Promise.all([
    getWeekReview(user.id, week),
    getAreaStatus(user.id, today),
    minimumsByArea(user.id, week, end, basics.planStart),
    getScoreHistory(user.id, addDays(thisWeek, -7 * 7)),
    getMonthPlan(user.id, month),
  ]);

  const weeks = Array.from({ length: 8 }, (_, i) => addDays(thisWeek, -7 * (7 - i)));
  return (
    <ReviewBoard
      key={week}
      week={week}
      weekLabel={`${formatDay(week, { day: "numeric", month: "short" })} to ${formatDay(addDays(week, 6), { day: "numeric", month: "short" })}`}
      prevWeek={addDays(week, -7)}
      nextWeek={week < thisWeek ? addDays(week, 7) : null}
      focus={basics.focus}
      review={review}
      areas={status.map((s) => {
        const m = mins.get(s.id);
        return { id: s.id, level: s.level, criteria: s.criteria, identity: s.identity, canLevelUp: s.canLevelUp, metInARow: s.metInARow, minPct: m && m.due ? Math.round((m.done / m.due) * 100) : null };
      })}
      history={{
        weeks: weeks.map((w) => ({ week: w, label: formatDay(w, { day: "numeric", month: "short" }) })),
        scores: Object.fromEntries(LIFE_AREA_IDS.map((a) => [a, weeks.map((w) => history.find((h) => h.area === a && h.week === w)?.score ?? null)])),
      }}
      month={{
        month,
        label: formatMonth(month, { month: "long" }),
        lastSunday: inLastWeekOfMonth(today),
        focus: monthPlan?.focus ?? basics.focus,
        sentence: monthPlan?.sentence ?? "",
      }}
    />
  );
}

