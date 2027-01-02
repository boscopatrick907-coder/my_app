import "server-only";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { challengeLog, contactLog, person, userPlan } from "@/db/schema";
import { addDays, weekStart } from "./dates";
import { challengeFor, contactDue, daysToBirthday, ladderWeek } from "./people";

export async function getPeople(userId: string, today: string) {
  const [[plan], people, contacts, challenges] = await Promise.all([
    db
      .select({ start: userPlan.peopleStart })
      .from(userPlan)
      .where(eq(userPlan.userId, userId)),
    db
      .select()
      .from(person)
      .where(eq(person.userId, userId))
      .orderBy(asc(person.createdAt)),
    db
      .select()
      .from(contactLog)
      .where(
        and(
          eq(contactLog.userId, userId),
          gte(contactLog.day, addDays(today, -89)),
        ),
      )
      .orderBy(desc(contactLog.day), desc(contactLog.createdAt)),
    db
      .select()
      .from(challengeLog)
      .where(eq(challengeLog.userId, userId))
      .orderBy(desc(challengeLog.day), desc(challengeLog.createdAt)),
  ]);
  return { start: plan?.start ?? null, people, contacts, challenges };
}

/** The Today page: who's due, birthdays, and the week's challenge. */
export async function getPeopleToday(userId: string, day: string) {
  const [[plan], people, done] = await Promise.all([
    db
      .select({ start: userPlan.peopleStart })
      .from(userPlan)
      .where(eq(userPlan.userId, userId)),
    db
      .select({
        id: person.id,
        name: person.name,
        circle: person.circle,
        everyDays: person.everyDays,
        lastContact: person.lastContact,
        birthday: person.birthday,
      })
      .from(person)
      .where(eq(person.userId, userId)),
    db
      .select({ id: challengeLog.id })
      .from(challengeLog)
      .where(
        and(
          eq(challengeLog.userId, userId),
          gte(challengeLog.day, weekStart(day)),
        ),
      )
      .limit(1),
  ]);
  const week = Math.max(1, ladderWeek(plan?.start ?? null, day));
  const c = challengeFor(week);
  const order = ["family", "close", "friend", "network", "new"];
  return {
    due: people
      .filter((p) => contactDue(p, day) && p.lastContact !== day)
      .sort((a, b) => order.indexOf(a.circle) - order.indexOf(b.circle))
      .map((p) => ({ id: p.id, name: p.name })),
    birthdays: people
      .map((p) => ({
        id: p.id,
        name: p.name,
        in: daysToBirthday(p.birthday, day),
      }))
      .filter(
        (p): p is { id: string; name: string; in: number } =>
          p.in !== null && p.in <= 1,
      ),
    challenge: { title: c.title, done: done.length > 0 },
  };
}

export type PeopleToday = Awaited<ReturnType<typeof getPeopleToday>>;
