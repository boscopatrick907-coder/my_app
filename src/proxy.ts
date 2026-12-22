import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const APP_ROUTES = ["/today", "/plan", "/money", "/dashboard", "/goals", "/routine", "/more", "/focus"];

/** Optimistic redirects from the session cookie only. Pages still verify the session. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = !!getSessionCookie(request);
  if (!signedIn && APP_ROUTES.some((r) => pathname.startsWith(r))) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  // Only "/" bounces signed-in visitors: redirecting the sign-in page on a stale cookie would loop.
  if (signedIn && pathname === "/") {
    return NextResponse.redirect(new URL("/today", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/today/:path*", "/plan/:path*", "/money/:path*", "/dashboard/:path*", "/goals/:path*", "/routine/:path*", "/more/:path*", "/focus/:path*"],
};
