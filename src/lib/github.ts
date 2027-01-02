import "server-only";
import { cacheLife } from "next/cache";

/** GitHub usernames: letters, digits and single hyphens, up to 39 characters. */
export const GITHUB_LOGIN =
  /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/**
 * When a public GitHub account last pushed, from its public events (the last
 * 90 days, at most 100 events). Cached for a few minutes: GitHub allows only
 * 60 unauthenticated requests an hour. Returns null when GitHub can't be
 * reached or the account doesn't exist, so callers fall back to manual ticks.
 */
export async function githubPushTimes(login: string): Promise<string[] | null> {
  "use cache";
  cacheLife("minutes");
  if (!GITHUB_LOGIN.test(login)) return null;
  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(login)}/events/public?per_page=100`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "ma_app",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return null;
    const events = (await res.json()) as {
      type?: string;
      created_at?: string;
    }[];
    if (!Array.isArray(events)) return null;
    return events
      .filter((e) => e.type === "PushEvent" && typeof e.created_at === "string")
      .map((e) => e.created_at as string);
  } catch {
    return null;
  }
}
