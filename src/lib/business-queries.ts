import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { funding, industry, interview, lead, userPlan } from "@/db/schema";
import { offerOf, startupOf } from "./business";
import { weekdayIndex } from "./dates";

export async function getBusiness(userId: string) {
  const [leads, industries, interviews, programmes, [plan]] = await Promise.all(
    [
      db
        .select()
        .from(lead)
        .where(eq(lead.userId, userId))
        .orderBy(desc(lead.updatedAt)),
      db
        .select()
        .from(industry)
        .where(eq(industry.userId, userId))
        .orderBy(asc(industry.position), asc(industry.createdAt)),
      db
        .select()
        .from(interview)
        .where(eq(interview.userId, userId))
        .orderBy(desc(interview.day), desc(interview.createdAt)),
      db
        .select()
        .from(funding)
        .where(eq(funding.userId, userId))
        .orderBy(asc(funding.createdAt)),
      db
        .select({ offer: userPlan.offer, startup: userPlan.startup })
        .from(userPlan)
        .where(eq(userPlan.userId, userId)),
    ],
  );
  return {
    leads,
    industries,
    interviews,
    programmes,
    offer: offerOf(plan?.offer),
    startup: startupOf(plan?.startup),
  };
}

/** Tonight's job in the Business block, for the Today page. */
export async function getBusinessJob(userId: string, day: string) {
  const leads = await db
    .select({
      stage: lead.stage,
      contact: lead.contact,
      next: lead.nextFollowUp,
    })
    .from(lead)
    .where(eq(lead.userId, userId));
  const due = leads.filter(
    (l) =>
      l.contact === "ok" && l.stage === "contacted" && l.next && l.next <= day,
  ).length;
  const w = weekdayIndex(day);
  const dueText = due
    ? `${due} follow-up${due === 1 ? "" : "s"} due`
    : "no follow-ups due";
  if (w === 1 || w === 3)
    return `Follow-ups (${dueText}) and one problem interview`;
  if (w <= 4) return `8 new emails, ${dueText}`;
  return null;
}
