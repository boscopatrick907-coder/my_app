import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { DEFAULT_TZ, isValidTz } from "./dates";

export type CurrentUser = { id: string; name: string; email: string; createdAt: Date };

/** The signed-in user, or a redirect to /sign-in. Deduplicated per request. */
export const getUser = cache(async (): Promise<CurrentUser> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const { id, name, email, createdAt } = session.user;
  return { id, name, email, createdAt: new Date(createdAt) };
});

/** Same as getUser for Server Actions: returns null instead of redirecting. */
export async function getUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}

/** The viewer's time zone, sent by the browser in a cookie. */
export const getTz = cache(async (): Promise<string> => {
  const tz = (await cookies()).get("tz")?.value;
  return isValidTz(tz) ? tz : DEFAULT_TZ;
});
