"use server";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { challengeLog, contactLog, person, userPlan } from "@/db/schema";
import { isDay, nowIn, weekStart } from "@/lib/dates";
import { CHALLENGES, CIRCLES, circleOf, nextStart } from "@/lib/people";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
const circle = z.enum(CIRCLES.map((c) => c.id) as [string, ...string[]]);
const birthday = z
  .string()
  .regex(
    /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
    "Birthday: pick a day and a month.",
  )
  .nullable();
const everyDays = z
  .number()
  .int()
  .min(1, "At least every day.")
  .max(365)
  .nullable();

async function today() {
  return nowIn(await getTz()).day;
}

const personInput = z.object({
  name: z.string().trim().min(1, "Write a name first.").max(80),
  circle,
  everyDays: everyDays.optional(),
  birthday: birthday.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function addPerson(input: z.input<typeof personInput>) {
  return run(async (userId) => {
    const p = personInput.parse(input);
    await db.insert(person).values({
      userId,
      name: p.name,
      circle: p.circle,
      everyDays:
        p.everyDays === undefined ? circleOf(p.circle).everyDays : p.everyDays,
      birthday: p.birthday ?? null,
      notes: p.notes ?? "",
    });
  });
}

const personPatch = z.object({
  name: z.string().trim().min(1, "Write a name first.").max(80).optional(),
  circle: circle.optional(),
  everyDays: everyDays.optional(),
  birthday: birthday.optional(),
  notes: z.string().trim().max(1000).optional(),
  askNext: z.string().trim().max(300).optional(),
});

export async function updatePerson(
  id: string,
  input: z.input<typeof personPatch>,
) {
  return run(async (userId) => {
    uuid.parse(id);
    const p = personPatch.parse(input);
    if (!Object.keys(p).length) return;
    await db
      .update(person)
      .set(p)
      .where(and(eq(person.id, id), eq(person.userId, userId)));
  });
}

export async function deletePerson(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(person)
      .where(and(eq(person.id, id), eq(person.userId, userId)));
  });
}

async function refreshLast(userId: string, personId: string) {
  const [last] = await db
    .select({ day: contactLog.day })
    .from(contactLog)
    .where(
      and(eq(contactLog.userId, userId), eq(contactLog.personId, personId)),
    )
    .orderBy(desc(contactLog.day))
    .limit(1);
  await db
    .update(person)
    .set({ lastContact: last?.day ?? null })
    .where(and(eq(person.id, personId), eq(person.userId, userId)));
}

const contactInput = z.object({
  personId: uuid,
  kind: z.enum(["call", "message", "met", "talk"]),
  note: z.string().trim().max(500).optional(),
  day: day.optional(),
  /** Clear "ask next time" once it's been asked. */
  asked: z.boolean().optional(),
});

/** Logs a call, a message or a visit, and moves the person's next reminder. */
export async function logContact(input: z.input<typeof contactInput>) {
  return run(async (userId) => {
    const c = contactInput.parse(input);
    const d = c.day ?? (await today());
    if (d > (await today())) return fail("That day hasn't come yet.");
    const [p] = await db
      .select({ id: person.id })
      .from(person)
      .where(and(eq(person.id, c.personId), eq(person.userId, userId)));
    if (!p) return fail("That person is no longer in your list.");
    await db.insert(contactLog).values({
      userId,
      personId: c.personId,
      day: d,
      kind: c.kind,
      note: c.note ?? "",
    });
    await refreshLast(userId, c.personId);
    if (c.asked)
      await db
        .update(person)
        .set({ askNext: "" })
        .where(eq(person.id, c.personId));
  });
}

const metInput = z.object({
  name: z.string().trim().max(80),
  note: z.string().trim().max(500),
  keep: z.boolean(),
});

/** Someone new: logs the conversation, and adds them to New people if you want to remember them. */
export async function metSomeone(input: z.input<typeof metInput>) {
  return run(async (userId) => {
    const m = metInput.parse(input);
    if (!m.name && !m.note)
      return fail("Write who it was or what you talked about.");
    const d = await today();
    let personId: string | null = null;
    if (m.keep && m.name) {
      const [p] = await db
        .insert(person)
        .values({
          userId,
          name: m.name,
          circle: "new",
          everyDays: null,
          lastContact: d,
          notes: m.note,
        })
        .returning({ id: person.id });
      personId = p.id;
    }
    await db.insert(contactLog).values({
      userId,
      personId,
      day: d,
      kind: "new",
      note: [m.name, m.note].filter(Boolean).join(": "),
    });
  });
}

export async function deleteContact(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    const [c] = await db
      .delete(contactLog)
      .where(and(eq(contactLog.id, id), eq(contactLog.userId, userId)))
      .returning({ personId: contactLog.personId });
    if (c?.personId) await refreshLast(userId, c.personId);
  });
}

const challengeInput = z.object({
  challenge: z.enum(CHALLENGES.map((c) => c.id) as [string, ...string[]]),
  note: z.string().trim().max(1000),
  feel: z.enum(["easy", "ok", "hard"]),
});

/** The week's challenge, done: one per week (doing it again replaces the note). */
export async function logChallenge(input: z.input<typeof challengeInput>) {
  return run(async (userId) => {
    const c = challengeInput.parse(input);
    const d = await today();
    const mon = weekStart(d);
    const existing = await db
      .select({
        id: challengeLog.id,
        day: challengeLog.day,
        challenge: challengeLog.challenge,
      })
      .from(challengeLog)
      .where(eq(challengeLog.userId, userId));
    const same = existing.find(
      (e) => e.day >= mon && e.challenge === c.challenge,
    );
    if (same) {
      await db
        .update(challengeLog)
        .set({ note: c.note, feel: c.feel })
        .where(eq(challengeLog.id, same.id));
      return;
    }
    await db.insert(challengeLog).values({ userId, day: d, ...c });
  });
}

export async function deleteChallenge(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(challengeLog)
      .where(and(eq(challengeLog.id, id), eq(challengeLog.userId, userId)));
  });
}

/** Starts the 12 weeks again: this Monday, or next Monday. */
export async function restartLadder(when: "this" | "next") {
  return run(async (userId) => {
    const w = z.enum(["this", "next"]).parse(when);
    const d = await today();
    await db
      .update(userPlan)
      .set({ peopleStart: w === "this" ? weekStart(d) : nextStart(d) })
      .where(eq(userPlan.userId, userId));
  });
}
