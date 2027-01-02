"use server";

import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  expense,
  funding,
  industry,
  interview,
  lead,
  userPlan,
} from "@/db/schema";
import {
  EMPTY_STARTUP,
  INDUSTRY_CRITERIA,
  STAGE_IDS,
  nextFollowUp,
  offerOf,
  startupOf,
  toFcfa,
} from "@/lib/business";
import { addDays, isDay, nowIn } from "@/lib/dates";
import { fail, run } from "@/lib/run-action";
import { getTz } from "@/lib/session";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Invalid date.");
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

async function ownLead(userId: string, id: string) {
  uuid.parse(id);
  const [l] = await db
    .select()
    .from(lead)
    .where(and(eq(lead.id, id), eq(lead.userId, userId)));
  return l ?? null;
}

/* ---------- pipeline ---------- */

/** One business per line: "Name, City, Country, email or website" (commas or tabs). */
export async function addLeads(lines: string) {
  return run(async (userId) => {
    const rows = z
      .string()
      .max(60_000, "That list is too long. Paste up to 300 lines at a time.")
      .parse(lines)
      .split("\n")
      .map((l) => l.split(/\t|,|;/).map((x) => x.trim()))
      .filter((p) => p[0]);
    if (!rows.length) return fail("Paste at least one business name.");
    if (rows.length > 300) return fail("Paste up to 300 lines at a time.");
    const existing = new Set(
      (
        await db
          .select({ name: lead.name })
          .from(lead)
          .where(eq(lead.userId, userId))
      ).map((l) => l.name.toLowerCase()),
    );
    const fresh = rows.filter((p) => !existing.has(p[0].toLowerCase()));
    if (!fresh.length) return fail("All of these are already in your list.");
    await db.insert(lead).values(
      fresh.map(([name, city = "", country = "", reach = ""]) => ({
        userId,
        name: name.slice(0, 120),
        city: city.slice(0, 80),
        country: country.slice(0, 60),
        reach: reach.slice(0, 200),
      })),
    );
  });
}

const leadInput = z.object({
  name: text(120, "Name"),
  city: z.string().trim().max(80),
  country: z.string().trim().max(60),
  reach: z.string().trim().max(200),
  valueEur: z.number().int().min(0).max(1_000_000).nullable(),
  monthly: z.boolean(),
  contact: z.enum(["ok", "hold", "never"]),
  note: z.string().trim().max(1000),
});

export async function saveLead(
  id: string | null,
  input: z.input<typeof leadInput>,
) {
  return run(async (userId) => {
    const l = leadInput.parse(input);
    if (!id) {
      await db.insert(lead).values({ ...l, userId });
      return;
    }
    const cur = await ownLead(userId, id);
    if (!cur) return fail("That business is no longer in your list.");
    // Follow-ups stop while you wait for a reply, and start again from today when contact is allowed.
    const next =
      l.contact !== "ok"
        ? null
        : cur.stage === "contacted" && cur.contactedOn
          ? nextFollowUp(cur.contactedOn, cur.followUps)
          : cur.nextFollowUp;
    await db
      .update(lead)
      .set({ ...l, nextFollowUp: next, updatedAt: new Date() })
      .where(eq(lead.id, id));
  });
}

export async function setLeadStage(id: string, stage: string) {
  return run(async (userId) => {
    const s = z.enum(STAGE_IDS as [string, ...string[]]).parse(stage);
    const cur = await ownLead(userId, id);
    if (!cur) return fail("That business is no longer in your list.");
    const d = await today();
    const patch: Partial<typeof lead.$inferInsert> = {
      stage: s,
      updatedAt: new Date(),
    };
    if (s === "contacted") {
      const on = cur.contactedOn ?? d;
      patch.contactedOn = on;
      patch.nextFollowUp =
        cur.contact === "ok" ? nextFollowUp(on, cur.followUps) : null;
    } else {
      patch.nextFollowUp = null;
    }
    if (s === "won" && !cur.wonOn) patch.wonOn = d;
    await db.update(lead).set(patch).where(eq(lead.id, id));
  });
}

/** You sent the next email yourself: the first one, or a follow-up. */
export async function markEmailSent(id: string) {
  return run(async (userId) => {
    const cur = await ownLead(userId, id);
    if (!cur) return fail("That business is no longer in your list.");
    if (cur.contact === "never")
      return fail("This business is marked Never contact.");
    if (cur.contact === "hold")
      return fail(
        "You're waiting for their reply: don't email them again yet.",
      );
    const d = await today();
    if (cur.stage === "new") {
      await db
        .update(lead)
        .set({
          stage: "contacted",
          contactedOn: d,
          followUps: 0,
          nextFollowUp: nextFollowUp(d, 0),
          updatedAt: new Date(),
        })
        .where(eq(lead.id, id));
      return;
    }
    if (cur.stage !== "contacted" || !cur.contactedOn)
      return fail("Only businesses you've contacted get follow-ups.");
    const sent = cur.followUps + 1;
    // A follow-up sent late moves the next one, so they stay a few days apart.
    const planned = nextFollowUp(cur.contactedOn, sent);
    const next = planned && planned <= d ? addDays(d, 4) : planned;
    await db
      .update(lead)
      .set({ followUps: sent, nextFollowUp: next, updatedAt: new Date() })
      .where(eq(lead.id, id));
  });
}

/** Records the deposit as money received (in FCFA) and marks the business won. */
export async function depositReceived(id: string) {
  return run(async (userId) => {
    const cur = await ownLead(userId, id);
    if (!cur) return fail("That business is no longer in your list.");
    if (cur.depositOn) return fail("The deposit is already recorded.");
    if (!cur.valueEur) return fail("Add the price in euros first (Edit).");
    const [plan] = await db
      .select({ offer: userPlan.offer })
      .from(userPlan)
      .where(eq(userPlan.userId, userId));
    const pct = offerOf(plan?.offer).depositPct;
    const eur = Math.round((cur.valueEur * pct) / 100);
    const d = await today();
    await db.transaction(async (tx) => {
      await tx
        .insert(expense)
        .values({
          userId,
          day: d,
          kind: "received",
          amount: toFcfa(eur),
          note: `Deposit ${pct}%: ${cur.name} (${eur} €)`,
        });
      await tx
        .update(lead)
        .set({
          depositOn: d,
          stage: cur.stage === "delivered" ? "delivered" : "won",
          wonOn: cur.wonOn ?? d,
          nextFollowUp: null,
          updatedAt: new Date(),
        })
        .where(eq(lead.id, id));
    });
  });
}

export async function deleteLead(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db.delete(lead).where(and(eq(lead.id, id), eq(lead.userId, userId)));
  });
}

/* ---------- the offer ---------- */

const template = z.object({
  subject: z.string().trim().max(200),
  body: z.string().trim().max(4000),
});
const offerInput = z.object({
  name: text(100, "Package name"),
  priceEur: z.number().int().min(0).max(100_000).nullable(),
  includes: z.array(z.string().trim().min(1).max(200)).max(12),
  depositPct: z.number().int().min(0).max(100),
  deliveryDays: z.number().int().min(1).max(120),
  monthlyEur: z.number().int().min(0).max(10_000).nullable(),
  monthlyIncludes: z.string().trim().max(200),
  templates: z.object({
    first: template,
    day3: template,
    day7: template,
    proposal: template,
  }),
});

export async function saveOffer(input: z.input<typeof offerInput>) {
  return run(async (userId) => {
    const o = offerInput.parse(input);
    await db
      .update(userPlan)
      .set({ offer: o })
      .where(eq(userPlan.userId, userId));
  });
}

/* ---------- startup: industries, interviews, one-pager, funding ---------- */

export async function addIndustry(name: string) {
  return run(async (userId) => {
    const n = text(80, "Industry").parse(name);
    const [{ last }] = await db
      .select({ last: max(industry.position) })
      .from(industry)
      .where(eq(industry.userId, userId));
    await db
      .insert(industry)
      .values({ userId, name: n, position: (last ?? -1) + 1 });
  });
}

export async function setIndustryScore(
  id: string,
  criterion: number,
  score: number,
) {
  return run(async (userId) => {
    uuid.parse(id);
    const c = z
      .number()
      .int()
      .min(0)
      .max(INDUSTRY_CRITERIA.length - 1)
      .parse(criterion);
    const v = z.number().int().min(0).max(5).parse(score);
    const [row] = await db
      .select({ scores: industry.scores })
      .from(industry)
      .where(and(eq(industry.id, id), eq(industry.userId, userId)));
    if (!row) return fail("That industry is no longer in your list.");
    const scores = INDUSTRY_CRITERIA.map((_, i) => row.scores[i] ?? 0);
    scores[c] = v;
    await db.update(industry).set({ scores }).where(eq(industry.id, id));
  });
}

export async function saveIndustryNote(id: string, note: string) {
  return run(async (userId) => {
    uuid.parse(id);
    const n = z.string().trim().max(300).parse(note);
    await db
      .update(industry)
      .set({ note: n })
      .where(and(eq(industry.id, id), eq(industry.userId, userId)));
  });
}

export async function deleteIndustry(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(industry)
      .where(and(eq(industry.id, id), eq(industry.userId, userId)));
  });
}

const interviewInput = z.object({
  day,
  who: text(120, "Who"),
  industry: z.string().trim().max(80),
  problem: z.string().trim().max(160),
  tools: z.string().trim().max(200),
  wouldPay: z.enum(["yes", "maybe", "no"]),
  quote: z.string().trim().max(500),
});

export async function addInterview(input: z.input<typeof interviewInput>) {
  return run(async (userId) => {
    const i = interviewInput.parse(input);
    if (i.day > (await today())) return fail("Pick today or an earlier day.");
    await db.insert(interview).values({ ...i, userId });
  });
}

export async function deleteInterview(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(interview)
      .where(and(eq(interview.id, id), eq(interview.userId, userId)));
  });
}

const startupInput = z.object({
  oneLiner: z.string().trim().max(200),
  customer: z.string().trim().max(400),
  problem: z.string().trim().max(600),
  solution: z.string().trim().max(600),
  whyAi: z.string().trim().max(400),
  whyNow: z.string().trim().max(400),
  whyMe: z.string().trim().max(400),
  model: z.string().trim().max(300),
  competitors: z.string().trim().max(400),
  deckUrl: url,
  pilots: z.number().int().min(0).max(100_000),
  paying: z.number().int().min(0).max(100_000),
  mrrEur: z.number().int().min(0).max(10_000_000),
});

export async function saveStartup(
  input: Partial<z.input<typeof startupInput>>,
) {
  return run(async (userId) => {
    const [plan] = await db
      .select({ startup: userPlan.startup })
      .from(userPlan)
      .where(eq(userPlan.userId, userId));
    const s = startupInput.parse({
      ...EMPTY_STARTUP,
      ...startupOf(plan?.startup),
      ...input,
    });
    await db
      .update(userPlan)
      .set({ startup: s })
      .where(eq(userPlan.userId, userId));
  });
}

const fundingInput = z.object({
  name: text(120, "Name"),
  kind: z.enum([
    "accelerator",
    "incubator",
    "grant",
    "competition",
    "investor",
  ]),
  url,
  what: z.string().trim().max(300),
  deadline: day.nullable(),
});

export async function addFunding(input: z.input<typeof fundingInput>) {
  return run(async (userId) => {
    await db.insert(funding).values({ ...fundingInput.parse(input), userId });
  });
}

export async function updateFunding(
  id: string,
  patch: { status?: string; deadline?: string | null; note?: string },
) {
  return run(async (userId) => {
    uuid.parse(id);
    const p = z
      .object({
        status: z
          .enum(["check", "preparing", "sent", "interview", "accepted", "no"])
          .optional(),
        deadline: day.nullable().optional(),
        note: z.string().trim().max(300).optional(),
      })
      .parse(patch);
    await db
      .update(funding)
      .set(p)
      .where(and(eq(funding.id, id), eq(funding.userId, userId)));
  });
}

export async function deleteFunding(id: string) {
  return run(async (userId) => {
    uuid.parse(id);
    await db
      .delete(funding)
      .where(and(eq(funding.id, id), eq(funding.userId, userId)));
  });
}
