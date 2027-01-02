import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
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
  /** Public GitHub username: a push that day ticks "Push my work to GitHub". */
  githubUser: text("github_user").default("").notNull(),
  /** Set once the Mission upgrade (learning path, projects, Learn AI block) has been added. */
  missionSeeded: boolean("mission_seeded").default(false).notNull(),
  /** Set once the Body upgrade (home program, run, care, style) has been added. */
  bodySeeded: boolean("body_seeded").default(false).notNull(),
  /** Monday the 12-week home program started. */
  bodyStart: date("body_start", { mode: "string" }),
  /** "thu" | "sun": the day of the weekly run. */
  runDay: text("run_day").default("sun").notNull(),
  /** Set once the People upgrade (keep-in-touch list, confidence ladder) has been added. */
  peopleSeeded: boolean("people_seeded").default(false).notNull(),
  /** Monday the 12-week confidence ladder started. */
  peopleStart: date("people_start", { mode: "string" }),
  /** Set once the Mind upgrade (shelves, reading block, notes and practice) has been added. */
  mindSeeded: boolean("mind_seeded").default(false).notNull(),
  /** Set once the Money upgrade (clients pipeline, offer, startup path) has been added. */
  businessSeeded: boolean("business_seeded").default(false).notNull(),
  /** The website offer and the email templates (see src/lib/business.ts). Null = the defaults. */
  offer: jsonb("offer"),
  /** The startup one-pager and its numbers (see src/lib/business.ts). Null = empty. */
  startup: jsonb("startup"),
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
    blockId: uuid("block_id").references(() => routineBlock.id, {
      onDelete: "set null",
    }),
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
  (t) => [
    primaryKey({ columns: [t.habitId, t.day] }),
    index("habit_check_user_day_idx").on(t.userId, t.day),
  ],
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
    /** Topic shelf (see SHELVES in src/lib/mind.ts). */
    shelf: text("shelf"),
    pages: integer("pages"),
    /** The page you're on. */
    page: integer("page").default(0).notNull(),
    startedOn: date("started_on", { mode: "string" }),
    /** 1 to 5, set when finished. */
    rating: integer("rating"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("book_user_idx").on(t.userId)],
);

/** Pages read on a day: the page you reached and how many pages that was. */
export const readingLog = pgTable(
  "reading_log",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    toPage: integer("to_page").notNull(),
    pages: integer("pages").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.bookId, t.day] }),
    index("reading_log_user_day_idx").on(t.userId, t.day),
  ],
);

/**
 * What you keep from a book. kind: "idea" | "quote" | "practice".
 * A practice is something to do differently; it's active until endedOn is set.
 */
export const bookNote = pgTable(
  "book_note",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    kind: text("kind").default("idea").notNull(),
    text: text("text").notNull(),
    page: integer("page"),
    day: date("day", { mode: "string" }).notNull(),
    endedOn: date("ended_on", { mode: "string" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("book_note_user_idx").on(t.userId, t.day)],
);

/** A day you did a practice. */
export const practiceCheck = pgTable(
  "practice_check",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    noteId: uuid("note_id")
      .notNull()
      .references(() => bookNote.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.noteId, t.day] }),
    index("practice_check_user_day_idx").on(t.userId, t.day),
  ],
);

/* ---------- body: home program, runs, care, style ---------- */

/** A workout done. kind: "strength" | "mobility" | "long" | "run". feel: "easy" | "ok" | "hard". */
export const workoutLog = pgTable(
  "workout_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    /** Session id from the program, e.g. "A". */
    session: text("session").default("").notNull(),
    week: integer("week"),
    rounds: integer("rounds"),
    minutes: integer("minutes"),
    meters: integer("meters"),
    pushups: integer("pushups"),
    feel: text("feel").default("ok").notNull(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("workout_log_user_day_idx").on(t.userId, t.day)],
);

/** The fitness test, every 4 weeks. */
export const bodyTest = pgTable(
  "body_test",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    pushups: integer("pushups"),
    plankSec: integer("plank_sec"),
    squats: integer("squats"),
    runMin: integer("run_min"),
    weightKg: integer("weight_kg"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("body_test_user_idx").on(t.userId, t.day)],
);

/** Something to do every few days: haircut, nails, ironing… */
export const groomTask = pgTable(
  "groom_task",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    everyDays: integer("every_days").notNull(),
    lastDone: date("last_done", { mode: "string" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("groom_task_user_idx").on(t.userId)],
);

/** A wardrobe piece or a care product. list: "wardrobe" | "care". status: "check" | "have" | "need". */
export const bodyItem = pgTable(
  "body_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    list: text("list").notNull(),
    category: text("category").default("").notNull(),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    note: text("note").default("").notNull(),
    status: text("status").default("check").notNull(),
    priceFcfa: integer("price_fcfa"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("body_item_user_idx").on(t.userId, t.list)],
);

/* ---------- mission: learning path, projects, applications ---------- */

/**
 * One course or book in the learning path, in order. It lives in a timetable
 * block on some weekdays; on those days the first unfinished item of that
 * block is "today's lesson".
 */
export const course = pgTable(
  "course",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    /** Who teaches it and where: "Harvard, free", "Coursera". */
    provider: text("provider").default("").notNull(),
    /** "course" | "book" */
    kind: text("kind").default("course").notNull(),
    url: text("url").default("").notNull(),
    /** "lectures", "modules", "chapters"… */
    unit: text("unit").default("modules").notNull(),
    total: integer("total").notNull(),
    done: integer("done").default(0).notNull(),
    blockId: uuid("block_id").references(() => routineBlock.id, {
      onDelete: "set null",
    }),
    /** Bitmask of weekdays inside that block, bit 0 = Monday. */
    days: integer("days").default(127).notNull(),
    /** Target window, "YYYY-MM". */
    startMonth: text("start_month").notNull(),
    endMonth: text("end_month").notNull(),
    finishedOn: date("finished_on", { mode: "string" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("course_user_idx").on(t.userId)],
);

/** "What I learned today": one line a day, turned into posts on Sunday. */
export const learnLog = pgTable(
  "learn_log",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    line: text("line").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** A real project. `stage` 0–5 follows the build method shown on the Mission page. status: "active" | "paused" | "done". */
export const project = pgTable(
  "project",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    /** Who it is for and what it does, one sentence. */
    pitch: text("pitch").default("").notNull(),
    /** The next milestone. */
    next: text("next").default("").notNull(),
    url: text("url").default("").notNull(),
    stage: integer("stage").default(0).notNull(),
    status: text("status").default("active").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("project_user_idx").on(t.userId)],
);

/** Something visible shipped for a project on a day: a demo, a feature, a video. */
export const projectShip = pgTable(
  "project_ship",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.day] }),
    index("project_ship_user_day_idx").on(t.userId, t.day),
  ],
);

/** An internship application. status: "applied" | "replied" | "interview" | "offer" | "no". */
export const application = pgTable(
  "application",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    company: text("company").notNull(),
    role: text("role").default("").notNull(),
    url: text("url").default("").notNull(),
    appliedOn: date("applied_on", { mode: "string" }).notNull(),
    status: text("status").default("applied").notNull(),
    followedUpOn: date("followed_up_on", { mode: "string" }),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("application_user_idx").on(t.userId)],
);

/* ---------- money: clients pipeline and the startup ---------- */

/**
 * A business you sell a website to. stage: "new" | "contacted" | "replied" | "call" | "proposal" | "won" | "delivered" | "lost".
 * contact: "ok" | "hold" (wait for their reply, no follow-ups) | "never".
 */
export const lead = pgTable(
  "lead",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    city: text("city").default("").notNull(),
    country: text("country").default("").notNull(),
    /** Email address or website. */
    reach: text("reach").default("").notNull(),
    stage: text("stage").default("new").notNull(),
    contact: text("contact").default("ok").notNull(),
    /** Price agreed or proposed, in euros. */
    valueEur: integer("value_eur"),
    monthly: boolean("monthly").default(false).notNull(),
    contactedOn: date("contacted_on", { mode: "string" }),
    followUps: integer("follow_ups").default(0).notNull(),
    nextFollowUp: date("next_follow_up", { mode: "string" }),
    wonOn: date("won_on", { mode: "string" }),
    depositOn: date("deposit_on", { mode: "string" }),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("lead_user_idx").on(t.userId)],
);

/** An industry scored for a vertical AI SaaS: six scores from 0 (not scored) to 5, in the order of INDUSTRY_CRITERIA. */
export const industry = pgTable(
  "industry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    scores: integer("scores").array().default([0, 0, 0, 0, 0, 0]).notNull(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("industry_user_idx").on(t.userId)],
);

/** A problem interview. wouldPay: "yes" | "maybe" | "no". */
export const interview = pgTable(
  "interview",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    who: text("who").notNull(),
    industry: text("industry").default("").notNull(),
    /** Their biggest time-waster, in a few words; repeated problems are counted. */
    problem: text("problem").default("").notNull(),
    tools: text("tools").default("").notNull(),
    wouldPay: text("would_pay").default("maybe").notNull(),
    quote: text("quote").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("interview_user_day_idx").on(t.userId, t.day)],
);

/** A funding programme: accelerator, grant, competition or investor. status: "check" | "preparing" | "sent" | "interview" | "accepted" | "no". */
export const funding = pgTable(
  "funding",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").default("accelerator").notNull(),
    url: text("url").default("").notNull(),
    what: text("what").default("").notNull(),
    deadline: date("deadline", { mode: "string" }),
    status: text("status").default("check").notNull(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("funding_user_idx").on(t.userId)],
);

export type Habit = typeof habit.$inferSelect;
export type Course = typeof course.$inferSelect;
export type Project = typeof project.$inferSelect;
export type Application = typeof application.$inferSelect;
export type Book = typeof book.$inferSelect;
export type Expense = typeof expense.$inferSelect;

/** Someone to keep in touch with. circle: "family" | "close" | "friend" | "network" | "new". everyDays null = no reminder. */
export const person = pgTable(
  "person",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    circle: text("circle").default("friend").notNull(),
    everyDays: integer("every_days"),
    lastContact: date("last_contact", { mode: "string" }),
    /** "MM-DD". */
    birthday: text("birthday"),
    /** What's going on in their life. */
    notes: text("notes").default("").notNull(),
    /** Something to ask or tell them next time. */
    askNext: text("ask_next").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("person_user_idx").on(t.userId)],
);

/** A conversation. kind: "call" | "message" | "met" | "new" (someone you didn't know). */
export const contactLog = pgTable(
  "contact_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    personId: uuid("person_id").references(() => person.id, {
      onDelete: "set null",
    }),
    day: date("day", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    note: text("note").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("contact_log_user_day_idx").on(t.userId, t.day)],
);

/** A confidence challenge done. challenge: an id from CHALLENGES in src/lib/people.ts. feel: "easy" | "ok" | "hard". */
export const challengeLog = pgTable(
  "challenge_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    challenge: text("challenge").notNull(),
    note: text("note").default("").notNull(),
    feel: text("feel").default("ok").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("challenge_log_user_day_idx").on(t.userId, t.day)],
);
