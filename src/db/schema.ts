import {
  bigint,
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/* ---------- Better Auth tables ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---------- App tables ---------- */

/** One block of the weekly timetable, e.g. "AI project 18:30–20:00, Mon–Fri". */
export const routineBlock = pgTable(
  "routine_block",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    detail: text("detail").default("").notNull(),
    area: text("area").notNull(),
    /** Minutes after midnight. */
    startMin: integer("start_min").notNull(),
    endMin: integer("end_min").notNull(),
    /** Bitmask of weekdays, bit 0 = Monday … bit 6 = Sunday. */
    days: integer("days").notNull(),
    /** false = shown in the timetable but not ticked (meals, travel). */
    tracked: boolean("tracked").default(true).notNull(),
    /** Optional count to log with the tick, e.g. "pages" or "push-ups". */
    unit: text("unit"),
    target: integer("target"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("routine_block_user_idx").on(t.userId)],
);

/** A ticked block on a given day. Absence means not done. */
export const checkin = pgTable(
  "checkin",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockId: uuid("block_id")
      .notNull()
      .references(() => routineBlock.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    value: integer("value"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.blockId, t.day] }),
    index("checkin_user_day_idx").on(t.userId, t.day),
  ],
);

export const goal = pgTable(
  "goal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    why: text("why").default("").notNull(),
    area: text("area").notNull(),
    dueDate: date("due_date", { mode: "string" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("goal_user_idx").on(t.userId)],
);

/**
 * A measurable result of a goal. `source` null = updated by hand;
 * "block:<id>" = days that block was ticked; "block-sum:<id>" = sum of its logged counts;
 * "good-days" = days with 80%+ of the timetable done.
 */
export const measure = pgTable(
  "measure",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goal.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    current: numeric("current", { mode: "number" }).default(0).notNull(),
    target: numeric("target", { mode: "number" }).notNull(),
    unit: text("unit").default("").notNull(),
    source: text("source"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("measure_goal_idx").on(t.goalId)],
);

export const step = pgTable(
  "step",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goal.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    done: boolean("done").default(false).notNull(),
    doneAt: timestamp("done_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("step_goal_idx").on(t.goalId)],
);

export type RoutineBlock = typeof routineBlock.$inferSelect;
export type Goal = typeof goal.$inferSelect;
export type Measure = typeof measure.$inferSelect;
export type Step = typeof step.$inferSelect;
