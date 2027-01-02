import type { Metadata } from "next";
import { Suspense } from "react";
import { addDays, nowIn, weekStart } from "@/lib/dates";
import { getMission } from "@/lib/mission-queries";
import { getPlanBasics } from "@/lib/plan-queries";
import { getTz, getUser } from "@/lib/session";
import { MissionBoard } from "./mission-board";

export const metadata: Metadata = { title: "Mission" };

export default function MissionPage() {
  return (
    <Suspense
      fallback={
        <div
          className="skeleton"
          style={{ height: 480, marginTop: 28, borderRadius: 10 }}
          aria-label="Loading mission"
        />
      }
    >
      <MissionView />
    </Suspense>
  );
}

async function MissionView() {
  const [user, tz] = await Promise.all([getUser(), getTz()]);
  const today = nowIn(tz).day;
  await getPlanBasics(user.id, today);
  const m = await getMission(user.id, today, tz);
  const week = weekStart(today);
  return (
    <MissionBoard
      today={today}
      week={week}
      weekDays={Array.from({ length: 7 }, (_, i) => addDays(week, i))}
      blocks={m.blocks}
      courses={m.courses.map((c) => ({
        id: c.id,
        title: c.title,
        provider: c.provider,
        kind: c.kind,
        url: c.url,
        unit: c.unit,
        total: c.total,
        done: c.done,
        blockId: c.blockId,
        days: c.days,
        startMonth: c.startMonth,
        endMonth: c.endMonth,
      }))}
      projects={m.projects.map((p) => ({
        id: p.id,
        name: p.name,
        pitch: p.pitch,
        next: p.next,
        url: p.url,
        stage: p.stage,
        status: p.status,
      }))}
      ships={m.ships.map((s) => ({
        projectId: s.projectId,
        day: s.day,
        note: s.note,
      }))}
      apps={m.apps.map((a) => ({
        id: a.id,
        company: a.company,
        role: a.role,
        url: a.url,
        appliedOn: a.appliedOn,
        status: a.status,
        followedUpOn: a.followedUpOn,
        note: a.note,
      }))}
      lines={m.lines}
      github={m.github}
    />
  );
}
