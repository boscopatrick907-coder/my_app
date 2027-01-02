import "server-only";
import { and, eq, isNull, max } from "drizzle-orm";
import { db } from "@/db";
import {
  funding,
  habit,
  industry,
  lead,
  routineBlock,
  userPlan,
} from "@/db/schema";
import { SEED_FUNDING, SEED_INDUSTRIES } from "./business";
import { SEED_HABITS } from "./plan";

/**
 * Adds the Money upgrade to an account once: the new money habits, an email
 * count on the Business block, the industries to score, the funding
 * programmes, and the two contact rules already agreed (never Celtic School;
 * wait for Mons to reply). Each step skips what the account already has.
 */
export async function seedBusiness(userId: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(userPlan)
      .set({ businessSeeded: true })
      .where(
        and(eq(userPlan.userId, userId), eq(userPlan.businessSeeded, false)),
      )
      .returning({ userId: userPlan.userId });
    if (!claimed.length) return;

    await tx
      .update(routineBlock)
      .set({
        unit: "emails",
        target: 8,
        detail: "New emails Mon, Wed, Fri; follow-ups and interviews Tue, Thu",
      })
      .where(
        and(
          eq(routineBlock.userId, userId),
          eq(routineBlock.title, "Business"),
          isNull(routineBlock.unit),
        ),
      );
    const blocks = await tx
      .select({ id: routineBlock.id, title: routineBlock.title })
      .from(routineBlock)
      .where(eq(routineBlock.userId, userId));

    const habits = await tx
      .select({ title: habit.title })
      .from(habit)
      .where(eq(habit.userId, userId));
    const titles = new Set(habits.map((h) => h.title));
    const missing = SEED_HABITS.filter(
      (h) => h.area === "money" && !titles.has(h.title),
    );
    if (missing.length) {
      const [{ last }] = await tx
        .select({ last: max(habit.position) })
        .from(habit)
        .where(eq(habit.userId, userId));
      const t0 = Date.now();
      await tx.insert(habit).values(
        missing.map((h, i) => ({
          userId,
          area: h.area,
          title: h.title,
          cadence: h.cadence ?? "day",
          target: h.target ?? 1,
          days: h.days ?? 127,
          blockId: h.block
            ? (blocks.find((b) => b.title === h.block)?.id ?? null)
            : null,
          auto: h.auto ?? null,
          position: (last ?? 0) + 1 + i,
          createdAt: new Date(t0 + i),
        })),
      );
    }

    const [hasIndustry] = await tx
      .select({ id: industry.id })
      .from(industry)
      .where(eq(industry.userId, userId))
      .limit(1);
    if (!hasIndustry)
      await tx
        .insert(industry)
        .values(SEED_INDUSTRIES.map((x, i) => ({ userId, position: i, ...x })));

    const [hasFunding] = await tx
      .select({ id: funding.id })
      .from(funding)
      .where(eq(funding.userId, userId))
      .limit(1);
    if (!hasFunding)
      await tx
        .insert(funding)
        .values(SEED_FUNDING.map((f) => ({ userId, ...f })));

    const [hasLead] = await tx
      .select({ id: lead.id })
      .from(lead)
      .where(eq(lead.userId, userId))
      .limit(1);
    if (!hasLead) {
      await tx.insert(lead).values([
        {
          userId,
          name: "Celtic School",
          stage: "lost",
          contact: "never",
          note: "Never contact.",
        },
        {
          userId,
          name: "Mons driving school",
          country: "Belgium",
          stage: "contacted",
          contact: "hold",
          note: "Don't email again until they reply. Rename with the school's real name.",
        },
      ]);
    }
  });
}
