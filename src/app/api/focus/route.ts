import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { routineBlock } from "@/db/schema";
import { auth } from "@/lib/auth";

/**
 * The signed-in user's focus blocks, read by the Android app's blocker, and the whole timetable
 * (`routine`), from which the user picks the blocks when a messaging app opens by itself.
 * Days are a bitmask (bit 0 = Monday … bit 6 = Sunday); minutes are after midnight, phone time.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Sign in first." }, { status: 401 });
  const rows = await db
    .select({
      title: routineBlock.title,
      days: routineBlock.days,
      startMin: routineBlock.startMin,
      endMin: routineBlock.endMin,
      focus: routineBlock.focus,
    })
    .from(routineBlock)
    .where(eq(routineBlock.userId, session.user.id))
    .orderBy(asc(routineBlock.startMin));
  const plain = ({ title, days, startMin, endMin }: (typeof rows)[number]) => ({ title, days, startMin, endMin });
  return Response.json(
    { blocks: rows.filter((r) => r.focus).map(plain), routine: rows.map(plain) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
