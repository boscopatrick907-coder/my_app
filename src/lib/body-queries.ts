import "server-only";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
  bodyItem,
  bodyTest,
  groomTask,
  userPlan,
  workoutLog,
} from "@/db/schema";
import { programWeek, sessionFor } from "./body";
import { addDays, daysBetween } from "./dates";

export async function getBody(userId: string, today: string) {
  const [[plan], logs, tests, grooming, items] = await Promise.all([
    db
      .select({ start: userPlan.bodyStart, runDay: userPlan.runDay })
      .from(userPlan)
      .where(eq(userPlan.userId, userId)),
    db
      .select()
      .from(workoutLog)
      .where(
        and(
          eq(workoutLog.userId, userId),
          gte(workoutLog.day, addDays(today, -111)),
        ),
      )
      .orderBy(desc(workoutLog.day), desc(workoutLog.createdAt)),
    db
      .select()
      .from(bodyTest)
      .where(eq(bodyTest.userId, userId))
      .orderBy(asc(bodyTest.day)),
    db
      .select()
      .from(groomTask)
      .where(eq(groomTask.userId, userId))
      .orderBy(asc(groomTask.position), asc(groomTask.createdAt)),
    db
      .select()
      .from(bodyItem)
      .where(eq(bodyItem.userId, userId))
      .orderBy(asc(bodyItem.position), asc(bodyItem.createdAt)),
  ]);
  return {
    start: plan?.start ?? null,
    runDay: plan?.runDay ?? "sun",
    logs,
    tests,
    grooming,
    items,
  };
}

/** Due once its interval has passed. Never done yet: not due; it starts counting the first time you tap Done. */
export const groomDue = (
  g: { lastDone: string | null; everyDays: number },
  day: string,
) => !!g.lastDone && daysBetween(g.lastDone, day) >= g.everyDays;

/** The Today page: the day's session, whether it's done, and grooming that's due. */
export async function getBodyToday(userId: string, day: string) {
  const [[plan], logs, grooming] = await Promise.all([
    db
      .select({ start: userPlan.bodyStart, runDay: userPlan.runDay })
      .from(userPlan)
      .where(eq(userPlan.userId, userId)),
    db
      .select({ kind: workoutLog.kind })
      .from(workoutLog)
      .where(and(eq(workoutLog.userId, userId), eq(workoutLog.day, day))),
    db
      .select({
        id: groomTask.id,
        title: groomTask.title,
        lastDone: groomTask.lastDone,
        everyDays: groomTask.everyDays,
      })
      .from(groomTask)
      .where(eq(groomTask.userId, userId))
      .orderBy(asc(groomTask.position)),
  ]);
  const week = Math.max(1, programWeek(plan?.start ?? null, day));
  const session = sessionFor(day, week, plan?.runDay ?? "sun");
  return {
    session: { id: session.id, name: session.name, kind: session.kind },
    done: logs.length > 0,
    due: grooming
      .filter((g) => groomDue(g, day))
      .map((g) => ({ id: g.id, title: g.title })),
  };
}
