import "server-only";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  application,
  course,
  learnLog,
  project,
  projectShip,
  routineBlock,
  userPlan,
} from "@/db/schema";
import { addDays, dayIn, weekStart } from "./dates";
import { githubPushTimes } from "./github";
import { lessonsFor } from "./mission";

export async function getCourses(userId: string) {
  return db
    .select()
    .from(course)
    .where(eq(course.userId, userId))
    .orderBy(asc(course.position), asc(course.createdAt));
}

/** Today's lesson per timetable block id, for the Today page. */
export async function getLessons(userId: string, day: string) {
  return lessonsFor(await getCourses(userId), day);
}

export async function getLearnLine(userId: string, day: string) {
  const [l] = await db
    .select({ line: learnLog.line })
    .from(learnLog)
    .where(and(eq(learnLog.userId, userId), eq(learnLog.day, day)));
  return l?.line ?? "";
}

export async function getMission(userId: string, today: string, tz: string) {
  const week = weekStart(today);
  const [courses, blocks, projects, ships, apps, lines, [plan]] =
    await Promise.all([
      getCourses(userId),
      db
        .select({
          id: routineBlock.id,
          title: routineBlock.title,
          startMin: routineBlock.startMin,
          endMin: routineBlock.endMin,
          days: routineBlock.days,
        })
        .from(routineBlock)
        .where(eq(routineBlock.userId, userId))
        .orderBy(asc(routineBlock.startMin)),
      db
        .select()
        .from(project)
        .where(eq(project.userId, userId))
        .orderBy(asc(project.position), asc(project.createdAt)),
      db
        .select()
        .from(projectShip)
        .where(
          and(
            eq(projectShip.userId, userId),
            gte(projectShip.day, addDays(today, -56)),
          ),
        )
        .orderBy(desc(projectShip.day)),
      db
        .select()
        .from(application)
        .where(eq(application.userId, userId))
        .orderBy(desc(application.appliedOn), desc(application.createdAt)),
      db
        .select({ day: learnLog.day, line: learnLog.line })
        .from(learnLog)
        .where(
          and(
            eq(learnLog.userId, userId),
            gte(learnLog.day, addDays(today, -13)),
            lte(learnLog.day, today),
          ),
        )
        .orderBy(asc(learnLog.day)),
      db
        .select({ login: userPlan.githubUser })
        .from(userPlan)
        .where(eq(userPlan.userId, userId)),
    ]);
  const login = plan?.login ?? "";
  const pushes = login ? await githubPushTimes(login) : null;
  return {
    week,
    courses,
    blocks,
    projects,
    ships,
    apps,
    lines,
    github: {
      login,
      /** null = GitHub couldn't be reached; otherwise the last push day, if any. */
      reachable: !login || pushes !== null,
      lastPush: pushes?.length ? dayIn(tz, pushes[0]) : null,
    },
  };
}
