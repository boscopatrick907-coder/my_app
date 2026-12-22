import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { STARTER_ROUTINE } from "./starter";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: { enabled: true, storage: "database" },
  trustedOrigins: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .filter((h): h is string => !!h)
    .map((h) => `https://${h}`),
  databaseHooks: {
    user: {
      create: {
        // Every new account starts with an editable copy of the starter timetable.
        after: async (created) => {
          await db.insert(schema.routineBlock).values(
            STARTER_ROUTINE.map((b) => ({
              userId: created.id,
              title: b.title,
              detail: b.detail,
              area: b.area,
              startMin: b.startMin,
              endMin: b.endMin,
              days: b.days,
              tracked: b.tracked ?? true,
              focus: b.focus ?? false,
              unit: b.unit ?? null,
              target: b.target ?? null,
            })),
          );
        },
      },
    },
  },
  plugins: [nextCookies()],
});
