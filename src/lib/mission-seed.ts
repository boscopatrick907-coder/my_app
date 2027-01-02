import "server-only";
import { and, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { course, habit, project, routineBlock, userPlan } from "@/db/schema";
import { addMonths, monthOf } from "./dates";
import { SEED_COURSES, SEED_HABITS, SEED_PROJECTS } from "./plan";

const OLD_STUDY = { start: 270, end: 390 };
const SPLIT_AT = 330;

/**
 * Adds the Mission upgrade to an account once: splits the 04:30–06:30 Study
 * block into Study (school) and Learn AI, updates the mission habits, and adds
 * the learning path and the starting projects. Each step skips what the
 * account already has, so a renamed or deleted item is never forced back.
 */
export async function seedMission(userId: string, today: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(userPlan)
      .set({ missionSeeded: true })
      .where(
        and(eq(userPlan.userId, userId), eq(userPlan.missionSeeded, false)),
      )
      .returning({ userId: userPlan.userId });
    if (!claimed.length) return;

    let blocks = await tx
      .select()
      .from(routineBlock)
      .where(eq(routineBlock.userId, userId));
    if (!blocks.some((b) => b.title === "Learn AI")) {
      const study = blocks.find(
        (b) =>
          b.title === "Study" &&
          b.startMin === OLD_STUDY.start &&
          b.endMin === OLD_STUDY.end,
      );
      if (study) {
        await tx
          .update(routineBlock)
          .set({
            endMin: SPLIT_AT,
            detail: "School: homework and revision, test myself",
          })
          .where(eq(routineBlock.id, study.id));
        await tx.insert(routineBlock).values({
          userId,
          title: "Learn AI",
          detail: "Today's lesson: Python, maths for ML or the ML course",
          area: "ai",
          startMin: SPLIT_AT,
          endMin: OLD_STUDY.end,
          days: study.days,
          tracked: true,
          focus: true,
        });
      }
      await tx
        .update(routineBlock)
        .set({ detail: "Build a real project, phone away" })
        .where(
          and(
            eq(routineBlock.userId, userId),
            eq(routineBlock.title, "AI project"),
            eq(
              routineBlock.detail,
              "AI learning or a coding project, phone away",
            ),
          ),
        );
      blocks = await tx
        .select()
        .from(routineBlock)
        .where(eq(routineBlock.userId, userId));
    }
    const blockId = (title: string) =>
      blocks.find((b) => b.title === title)?.id ?? null;

    const habits = await tx
      .select()
      .from(habit)
      .where(eq(habit.userId, userId));
    const old = habits.find(
      (h) => h.title === "30–60 min of coding or learning to code",
    );
    if (old)
      await tx
        .update(habit)
        .set({ title: "60 min building a real project" })
        .where(eq(habit.id, old.id));
    const push = habits.find(
      (h) => h.title === "Push my work to GitHub" && !h.auto,
    );
    if (push)
      await tx
        .update(habit)
        .set({ auto: "github" })
        .where(eq(habit.id, push.id));
    const titles = new Set(habits.map((h) => h.title));
    if (old) titles.add("60 min building a real project");
    const [{ last }] = await tx
      .select({ last: max(habit.position) })
      .from(habit)
      .where(eq(habit.userId, userId));
    const missing = SEED_HABITS.filter(
      (h) => h.area === "mission" && !titles.has(h.title),
    );
    if (missing.length) {
      const t0 = Date.now();
      await tx.insert(habit).values(
        missing.map((h, i) => ({
          userId,
          area: h.area,
          title: h.title,
          cadence: h.cadence ?? "day",
          target: h.target ?? 1,
          days: h.days ?? 127,
          blockId: h.block ? blockId(h.block) : null,
          auto: h.auto ?? null,
          position: (last ?? 0) + 1 + i,
          createdAt: new Date(t0 + i),
        })),
      );
    }

    const [hasCourse] = await tx
      .select({ id: course.id })
      .from(course)
      .where(eq(course.userId, userId))
      .limit(1);
    if (!hasCourse) {
      const month = monthOf(today);
      await tx.insert(course).values(
        SEED_COURSES.map((c, i) => ({
          userId,
          position: i,
          title: c.title,
          provider: c.provider,
          kind: c.kind,
          url: c.url,
          unit: c.unit,
          total: c.total,
          blockId: blockId(c.block),
          days: c.days,
          startMonth: addMonths(month, c.from),
          endMonth: addMonths(month, c.to),
        })),
      );
    }

    const [hasProject] = await tx
      .select({ id: project.id })
      .from(project)
      .where(eq(project.userId, userId))
      .limit(1);
    if (!hasProject) {
      await tx
        .insert(project)
        .values(SEED_PROJECTS.map((p, i) => ({ userId, position: i, ...p })));
    }
  });
}
