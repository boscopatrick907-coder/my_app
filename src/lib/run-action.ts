import "server-only";
import { refresh } from "next/cache";
import { z } from "zod";
import { getUserId } from "./session";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ok: ActionResult = { ok: true };
export const fail = (error: string): ActionResult => ({ ok: false, error });

async function requireUser() {
  const id = await getUserId();
  if (!id) throw new Error("Your session has ended. Sign in again.");
  return id;
}

/** Runs a mutation for the signed-in user and refreshes the page. */
export async function run(fn: (userId: string) => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    const userId = await requireUser();
    const res = await fn(userId);
    if (res && !res.ok) return res;
    refresh();
    return ok;
  } catch (err) {
    if (err instanceof z.ZodError) return fail(err.issues[0]?.message ?? "Check the values and try again.");
    console.error(err);
    return fail(err instanceof Error && err.message.startsWith("Your session") ? err.message : "Could not save. Try again.");
  }
}

