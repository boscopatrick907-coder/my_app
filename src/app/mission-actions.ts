"use server";

import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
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
import { isDay, nowIn } from "@/lib/dates";
import { GITHUB_LOGIN } from "@/lib/github";
import { BUILD_STAGES } from "@/lib/plan";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Pick a month.");
const url = z
  .string()
  .trim()
  .max(500, "That link is too long.")
  .refine(
    (u) => u === "" || /^https?:\/\/\S+$/.test(u),
    "Links start with https://",
  );
const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} can't be empty.`)
    .max(max, `${label} is too long.`);

async function today() {
  return nowIn(await getTz()).day;
}

/* ---------- learning path ---------- */

/** Adds or removes one finished unit (a lecture, module or chapter). */
export async function stepCourse(id: string, delta: 1 | -1) {
  return run(async (userId) => {
    uuid.parse(id);
    z.union([z.literal(1), z.literal(-1)]).parse(delta);
    const [c] = await db
      .select()
      .from(course)
      .where(and(eq(course.id, id), eq(course.userId, userId)));
    if (!c) return fail("That course no longer exists.");
    const done = Math.max(0, Math.min(c.total, c.done + delta));
    const finishedOn =
      done >= c.total ? (c.finishedOn ?? (await today())) : null;
    await db.update(course).set({ done, finishedOn }).where(eq(course.id, id));
  });
}

const courseInput = z
  .object({
    title: text(160, "Title"),
    provider: z.string().trim().max(120),
    kind: z.enum(["course", "book"]),
    url,
    unit: text(30, "Unit"),
    total: z.number().int().min(1, "At least 1.").max(500),
    done: z.number().int().min(0).max(500).default(0),
    blockId: uuid.nullable(),
    days: z.number().int().min(0).max(127),
    startMonth: month,
    endMonth: month,
  })
  .refine((c) => c.endMonth >= c.startMonth, {
    message: "The end month comes after the start month.",
    path: ["endMonth"],
  })
  .refine((c) => c.blockId === null || c.days > 0, {
    message: "Pick at least one day.",
    path: ["days"],
  });

async function ownBlock(userId: string, blockId: string | null) {
  if (!blockId) return true;
  const [b] = await db
    .select({ id: routineBlock.id })
    .from(routineBlock)
    .where(and(eq(routineBlock.id, blockId), eq(routineBlock.userId, userId)));
  return !!b;
}

export async function saveCourse(
  id: string | null,
  input: z.input<typeof courseInput>,
) {
  return run(async (userId) => {
    if (id) uuid.parse(id);
    const c = courseInput.parse(input);
    if (!(await ownBlock(userId, c.blockId)))
      return fail("That timetable block no longer exists.");
    const done = Math.min(c.done, c.total);
    const values = {
      ...c,
      done,
      finishedOn: done >= c.total ? await today() : null,
    };
    if (id) {
      await db
        .update(course)
        .set(values)
        .where(and(eq(course.id, id), eq(course.userId, userId)));
      return;
    }
    const [{ last }] = await db
      .select({ last: max(course.position) })
      .from(course)
      .where(eq(course.userId, userId));
    await db
      .insert(course)
      .values({ ...values, userId, position: (last ?? -1) + 1 });
  });
}

export async function moveCourse(id: string, dir: -1 | 1) {
  return run(async (userId) => {
    uuid.parse(id);
    const rows = await db
      .select({ id: course.id, position: course.position })
      .from(course)
      .where(eq(course.userId, userId))
      .orderBy(course.position);
    const i = rows.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return;
    const order = rows.map((r) => r.id);
    [order[i], order[j]] = [order[j], order[i]];
    await db.transaction(async (tx) => {
      for (const [pos, cid] of order.entries())
        await tx
          .update(course)
          .set({ position: pos })
          .where(eq(course.id, cid));
    });
  });
}

export async function deleteCourse(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(course)
      .where(and(eq(course.id, id), eq(course.userId, userId)));
  });
}

/** "What I learned today". An empty line removes the day's entry. */
export async function saveLearnLine(d: string, line: string) {
  return run(async (userId) => {
    day.parse(d);
    if (d > (await today())) return fail("That day hasn't happened yet.");
    const l = z
      .string()
      .trim()
      .max(280, "Keep it to one line (280 characters).")
      .parse(line);
    if (!l) {
      await db
        .delete(learnLog)
        .where(and(eq(learnLog.userId, userId), eq(learnLog.day, d)));
      return;
    }
    await db
      .insert(learnLog)
      .values({ userId, day: d, line: l })
      .onConflictDoUpdate({
        target: [learnLog.userId, learnLog.day],
        set: { line: l, updatedAt: new Date() },
      });
  });
}

/* ---------- projects ---------- */

const projectInput = z.object({
  name: text(80, "Name"),
  pitch: z.string().trim().max(240),
  next: z.string().trim().max(160),
  url,
});

export async function saveProject(
  id: string | null,
  input: z.input<typeof projectInput>,
) {
  return run(async (userId) => {
    if (id) uuid.parse(id);
    const p = projectInput.parse(input);
    if (id) {
      await db
        .update(project)
        .set(p)
        .where(and(eq(project.id, id), eq(project.userId, userId)));
      return;
    }
    const [{ last }] = await db
      .select({ last: max(project.position) })
      .from(project)
      .where(eq(project.userId, userId));
    await db
      .insert(project)
      .values({ ...p, userId, position: (last ?? -1) + 1 });
  });
}

export async function setProjectStage(id: string, stage: number) {
  return run(async (userId) => {
    uuid.parse(id);
    const s = z
      .number()
      .int()
      .min(0)
      .max(BUILD_STAGES.length - 1)
      .parse(stage);
    await db
      .update(project)
      .set({ stage: s })
      .where(and(eq(project.id, id), eq(project.userId, userId)));
  });
}

export async function setProjectStatus(
  id: string,
  status: "active" | "paused" | "done",
) {
  return run(async (userId) => {
    uuid.parse(id);
    const s = z.enum(["active", "paused", "done"]).parse(status);
    await db
      .update(project)
      .set({ status: s })
      .where(and(eq(project.id, id), eq(project.userId, userId)));
  });
}

export async function deleteProject(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(project)
      .where(and(eq(project.id, id), eq(project.userId, userId)));
  });
}

/** Marks something shipped for a project today (what, in a few words), or takes it back. */
export async function shipProject(id: string, shipped: boolean, note = "") {
  return run(async (userId) => {
    uuid.parse(id);
    const n = z.string().trim().max(160, "Keep it short.").parse(note);
    const [p] = await db
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, id), eq(project.userId, userId)));
    if (!p) return fail("That project no longer exists.");
    const d = await today();
    if (!shipped) {
      await db
        .delete(projectShip)
        .where(and(eq(projectShip.projectId, id), eq(projectShip.day, d)));
      return;
    }
    await db
      .insert(projectShip)
      .values({ userId, projectId: id, day: d, note: n })
      .onConflictDoUpdate({
        target: [projectShip.projectId, projectShip.day],
        set: { note: n },
      });
  });
}

export async function saveGithubUser(login: string) {
  return run(async (userId) => {
    const l = login
      .trim()
      .replace(/^@/, "")
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\/.*$/, "");
    if (l && !GITHUB_LOGIN.test(l))
      return fail(
        "That isn't a GitHub username. It's the name in github.com/your-name.",
      );
    await db
      .update(userPlan)
      .set({ githubUser: l })
      .where(eq(userPlan.userId, userId));
  });
}

/* ---------- internship applications ---------- */

export type ApplicationStatus =
  | "applied"
  | "replied"
  | "interview"
  | "offer"
  | "no";

const applicationInput = z.object({
  company: text(100, "Company"),
  role: z.string().trim().max(120),
  url,
  appliedOn: day,
  note: z.string().trim().max(300),
});

export async function addApplication(input: z.input<typeof applicationInput>) {
  return run(async (userId) => {
    const a = applicationInput.parse(input);
    if (a.appliedOn > (await today()))
      return fail("Pick today or an earlier day.");
    await db.insert(application).values({ ...a, userId });
  });
}

export async function setApplicationStatus(
  id: string,
  status: ApplicationStatus,
) {
  return run(async (userId) => {
    uuid.parse(id);
    const s = z
      .enum(["applied", "replied", "interview", "offer", "no"])
      .parse(status);
    await db
      .update(application)
      .set({ status: s })
      .where(and(eq(application.id, id), eq(application.userId, userId)));
  });
}

export async function markFollowedUp(id: string, done: boolean) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .update(application)
      .set({ followedUpOn: done ? await today() : null })
      .where(and(eq(application.id, id), eq(application.userId, userId)));
  });
}

export async function deleteApplication(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(application)
      .where(and(eq(application.id, id), eq(application.userId, userId)));
  });
}
