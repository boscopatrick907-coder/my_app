import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, isDay, nowIn } from "@/lib/dates";
import { getDay } from "@/lib/queries";
import { getTz, getUser } from "@/lib/session";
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

async function TodayView({ searchParams }: { searchParams: PageProps<"/today">["searchParams"] }) {
  const [user, tz, sp] = await Promise.all([getUser(), getTz(), searchParams]);
  const now = nowIn(tz);
  const requested = typeof sp.d === "string" && isDay(sp.d) && sp.d <= now.day ? sp.d : now.day;
  const blocks = await getDay(user.id, requested);
  const first = user.name.split(" ")[0];
  return (
    <TodayBoard
      key={requested}
      day={requested}
      today={now.day}
      nowMin={requested === now.day ? now.minutes : null}
      prevDay={addDays(requested, -1)}
      nextDay={requested < now.day ? addDays(requested, 1) : null}
      firstName={first}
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
