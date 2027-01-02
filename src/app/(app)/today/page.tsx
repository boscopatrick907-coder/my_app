import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, isDay, nowIn, weekStart, weekdayIndex } from "@/lib/dates";
import { getBodyToday } from "@/lib/body-queries";
import { getPeopleToday } from "@/lib/people-queries";
import { getBusinessJob } from "@/lib/business-queries";
import { PAGES_PER_NIGHT } from "@/lib/mind";
import { getReadingToday } from "@/lib/mind-queries";
import { lessonLabel } from "@/lib/mission";
import { getLearnLine, getLessons } from "@/lib/mission-queries";
import {
  getHabitsForDay,
  getJournal,
  getPlanBasics,
  getWeekPlan,
  getWeekReview,
} from "@/lib/plan-queries";
import { getDay } from "@/lib/queries";
import { getTz, getUser } from "@/lib/session";
import { DayTop, JournalCard, Minimums } from "./plan-today";
import { TodayBoard } from "./today-board";
import styles from "./today.module.css";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage({ searchParams }: PageProps<"/today">) {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayView searchParams={searchParams} />
    </Suspense>
  );
}

async function TodayView({
  searchParams,
}: {
  searchParams: PageProps<"/today">["searchParams"];
}) {
  const [user, tz, sp] = await Promise.all([getUser(), getTz(), searchParams]);
  const now = nowIn(tz);
  const requested =
    typeof sp.d === "string" && isDay(sp.d) && sp.d <= now.day ? sp.d : now.day;
  const basics = await getPlanBasics(user.id, now.day);
  const week = weekStart(requested);
  const [
    blocks,
    habits,
    journal,
    yesterday,
    lastWeek,
    thisWeek,
    lessons,
    learnLine,
    job,
    reading,
    body,
    people,
  ] = await Promise.all([
    getDay(user.id, requested),
    getHabitsForDay(user.id, requested, basics.planStart),
    getJournal(user.id, requested),
    getJournal(user.id, addDays(requested, -1)),
    getWeekPlan(user.id, addDays(week, -7)),
    weekdayIndex(requested) === 6 ? getWeekReview(user.id, week) : null,
    getLessons(user.id, requested),
    getLearnLine(user.id, requested),
    getBusinessJob(user.id, requested),
    getReadingToday(user.id, requested),
    getBodyToday(user.id, requested),
    getPeopleToday(user.id, requested),
  ]);
  const business = blocks.find((b) => b.title === "Business");
  const notes: Record<string, { text: string; href: string }> =
    Object.fromEntries(
      [...lessons].map(([blockId, c]) => [
        blockId,
        { text: lessonLabel(c), href: "/mission#learn" },
      ]),
    );
  if (business && job)
    notes[business.id] = { text: job, href: "/money#clients" };
  const k = body.session.kind;
  for (const b of blocks) {
    const text =
      b.title === "Home workout"
        ? k === "long"
          ? "Light today: the long session is at 07:00"
          : k === "run"
            ? "Run day: the plan is on Body"
            : k === "rest"
              ? "Rest day: a walk counts"
              : body.session.name
        : b.title === "Saturday long session"
          ? body.session.name
          : b.title === "Run"
            ? k === "run"
              ? "The weekly run: this week's plan"
              : "You run on Thursday: rest or walk"
            : null;
    if (text) notes[b.id] = { text, href: "/body" };
  }
  for (const id of reading.readingBlocks) {
    const b = reading.book;
    notes[id] = b
      ? {
          text: `${b.title}: aim for page ${b.pages ? Math.min(b.pages, b.page + PAGES_PER_NIGHT) : b.page + PAGES_PER_NIGHT}`,
          href: "/mind",
        }
      : { text: "No book open: pick the next one", href: "/mind" };
  }
  const first = user.name.split(" ")[0];
  const isToday = requested === now.day;
  const code = basics.code.split("\n").filter(Boolean);
  const daily = habits.filter(
    (h) => h.cadence === "day" && h.auto !== "code" && !h.linked,
  );
  return (
    <TodayBoard
      key={requested}
      day={requested}
      today={now.day}
      nowMin={requested === now.day ? now.minutes : null}
      prevDay={addDays(requested, -1)}
      nextDay={requested < now.day ? addDays(requested, 1) : null}
      firstName={first}
      dayNumber={
        Math.floor(
          (Date.parse(requested) - Date.parse(basics.planStart)) / 86_400_000,
        ) + 1
      }
      blocks={blocks.map((b) => ({
        id: b.id,
        title: b.title,
        detail: b.detail,
        area: b.area,
        startMin: b.startMin,
        endMin: b.endMin,
        tracked: b.tracked,
        unit: b.unit,
        target: b.target,
        done: b.done,
        value: b.value,
      }))}
      top={
        <DayTop
          isToday={isToday}
          topTask={yesterday?.topTask || null}
          extraAction={
            lastWeek?.extraArea && lastWeek.extraAction
              ? { area: lastWeek.extraArea, action: lastWeek.extraAction }
              : null
          }
          reviewDue={!!thisWeek && !thisWeek.done}
        />
      }
      lessons={notes}
      habits={
        <Minimums
          day={requested}
          isToday={isToday}
          habits={habits}
          focus={basics.focus}
          code={code}
          learnLine={learnLine}
          reading={reading}
          body={body}
          people={people}
        />
      }
      habitCount={`${daily.filter((h) => h.done).length}/${daily.length}`}
      journal={
        <JournalCard
          key={requested}
          day={requested}
          isToday={isToday}
          journal={journal}
        />
      }
      journalDone={!!journal}
    />
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading today">
      <div className={`skeleton ${styles.skelSky}`} />
      <div className={styles.list}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`skeleton ${styles.skelRow}`} />
        ))}
      </div>
    </div>
  );
}
