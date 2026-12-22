import { and, asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { routineBlock } from "@/db/schema";
import { auth } from "@/lib/auth";

/**
 * The signed-in user's focus blocks, read by the Android app's blocker.
 * Days are a bitmask (bit 0 = Monday … bit 6 = Sunday); minutes are after midnight, phone time.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  const rows = await db
    .select({ title: routineBlock.title, days: routineBlock.days, startMin: routineBlock.startMin, endMin: routineBlock.endMin })
    .from(routineBlock)
    .where(and(eq(routineBlock.userId, session.user.id), eq(routineBlock.focus, true)))
    .orderBy(asc(routineBlock.startMin));
  return Response.json({ blocks: rows }, { headers: { "Cache-Control": "private, no-store" } });
}
