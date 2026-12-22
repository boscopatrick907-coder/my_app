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
    /** Focus time: the Android app blocks distracting apps during this block. */
    focus: boolean("focus").default(false).notNull(),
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

/* ---------- life plan ---------- */

/** One row per user: the personal code and plan settings. */
export const userPlan = pgTable("user_plan", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** The personal code, one rule per line. */
  code: text("code").default("").notNull(),
  /** Monthly spending budget in FCFA, null = not set. */
  monthlyBudget: integer("monthly_budget"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Current level (1–4) of each life area. */
export const areaLevel = pgTable(
  "area_level",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    area: text("area").notNull(),
    level: integer("level").default(1).notNull(),
    /** Monday of the first week that counts towards the next level. */
    sinceWeek: date("since_week", { mode: "string" }).notNull(),
    /** "Who I'm becoming" in this area; empty = the plan's default. */
    identity: text("identity").default("").notNull(),
    /** Your own wording of levels 1–4; empty entries fall back to the plan's. */
    criteria: text("criteria").array().default([]).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.area] })],
);

/**
 * A daily minimum (cadence "day") or a weekly habit (cadence "week", `target` times a week).
 * `blockId` links it to a timetable block: ticking either one counts.
 * `auto` = "journal" or "expense": done when a journal entry or an expense exists that day.
 */
export const habit = pgTable(
  "habit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    area: text("area").notNull(),
    title: text("title").notNull(),
    cadence: text("cadence").default("day").notNull(),
    target: integer("target").default(1).notNull(),
    /** Bitmask of weekdays for daily habits, bit 0 = Monday. */
    days: integer("days").default(127).notNull(),
    blockId: uuid("block_id").references(() => routineBlock.id, { onDelete: "set null" }),
    auto: text("auto"),
    position: integer("position").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("habit_user_idx").on(t.userId)],
);

export const habitCheck = pgTable(
  "habit_check",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    habitId: uuid("habit_id")
      .notNull()
      .references(() => habit.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.day] }), index("habit_check_user_day_idx").on(t.userId, t.day)],
);

/** The 3-line evening journal. */
export const journal = pgTable(
  "journal",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    wentWell: text("went_well").default("").notNull(),
    improve: text("improve").default("").notNull(),
    topTask: text("top_task").default("").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Sunday review: a 1–10 score per area, and whether this week met the level's criteria. */
export const weekScore = pgTable(
  "week_score",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Monday of the week. */
    week: date("week", { mode: "string" }).notNull(),
    area: text("area").notNull(),
    score: integer("score").notNull(),
    met: boolean("met").default(false).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.week, t.area] })],
);

export const weekPlan = pgTable(
  "week_plan",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    week: date("week", { mode: "string" }).notNull(),
    extraArea: text("extra_area"),
    extraAction: text("extra_action").default("").notNull(),
    plan: text("plan").default("").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.week] })],
);

/** Focus areas and the monthly sentence. */
export const monthPlan = pgTable(
  "month_plan",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** "YYYY-MM". */
    month: text("month").notNull(),
    focus: text("focus").array().default([]).notNull(),
    sentence: text("sentence").default("").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.month] })],
);

/** Money in and out, in FCFA. kind: "spent" | "received" | "saved". */
export const expense = pgTable(
  "expense",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    amount: integer("amount").notNull(),
    note: text("note").default("").notNull(),
    kind: text("kind").default("spent").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("expense_user_day_idx").on(t.userId, t.day)],
);

/** Reading list, in reading order. kind: "book" | "article" | "paper" | "talk". status: "todo" | "reading" | "done". */
export const book = pgTable(
  "book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    author: text("author").default("").notNull(),
    area: text("area").notNull(),
    kind: text("kind").default("book").notNull(),
    url: text("url"),
    note: text("note").default("").notNull(),
    status: text("status").default("todo").notNull(),
    /** One thing to keep from it, written when you finish. */
    takeaway: text("takeaway").default("").notNull(),
    doneOn: date("done_on", { mode: "string" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("book_user_idx").on(t.userId)],
);

export type Habit = typeof habit.$inferSelect;
export type Book = typeof book.$inferSelect;
export type Expense = typeof expense.$inferSelect;
