/**
 * The Life structure plan: eight areas, four levels each, daily minimums,
 * weekly habits, the personal code and the reading list.
 */

export const LEVELS = [
  {
    n: 1,
    name: "Foundation",
    when: "Weeks 1–4",
    means: "Small daily minimums, done most days",
  },
  {
    n: 2,
    name: "Consistent",
    when: "Months 2–3",
    means: "Habits done without thinking",
  },
  { n: 3, name: "Strong", when: "Months 4–6", means: "Real, visible results" },
  {
    n: 4,
    name: "Mastery",
    when: "Months 6–12",
    means: "You can teach it to someone else",
  },
] as const;

/** Weeks in a row a level's criteria must be met before moving up. */
export const WEEKS_TO_LEVEL_UP = 4;

/**
 * Each area has an identity (who you're becoming) and four levels.
 * Both are defaults: every account can rewrite them on the Plan page.
 */
export const LIFE_AREAS = [
  {
    id: "body",
    name: "Body",
    identity:
      "I'm strong, rested, well dressed and I take care of the body I live in.",
    why: "Energy, presence and first impressions: all free, all trained at home.",
    levels: [
      "Fixed sleep 5 nights a week; the morning workout 5 days a week; skin care twice a day",
      "30 push-ups in a row; run 20 minutes without stopping; a clean, fitting basic wardrobe",
      "50 push-ups in a row; run 30 minutes or 5 km; groomed and dressed well every day",
      "Run 10 km; 10 pull-ups; people ask me how I train and how I dress",
    ],
  },
  {
    id: "mind",
    name: "Mind and emotions",
    identity:
      "I learn deeply, stay calm, keep my word to myself and act despite fear.",
    why: "Strong grades open the scholarship doors; books on people, money and business make you someone others follow; confidence comes from promises kept to yourself.",
    levels: [
      "2 focused study blocks a day; I read every night, even 5 pages; journal every night; I wait 10 minutes before reacting",
      "I test myself instead of rereading; a book every 2 weeks, with notes; a month without emotional texts or sulking",
      "Top 10 in my class; 12 books by June, each with one thing I now do differently; calm in conflict, I say what I think with respect",
      "Scholarship-level grades; 24 books a year; steady under pressure, friends come to me for advice",
    ],
  },
  {
    id: "mission",
    name: "Mission and coding",
    identity: "I'm an AI engineer who ships products people pay for.",
    why: "Coding is the mission and the future income: learn, build, ship, show it.",
    levels: [
      "Code every weekday; today's lesson done; a push to GitHub; portfolio online",
      "Python course finished; AI driving-theory tutor live; first open-source pull request merged",
      "A product used by 3 driving schools; 100 internship applications; ML course finished",
      "An internship offer or product revenue; I can explain how an AI app works in an interview",
    ],
  },
  {
    id: "money",
    name: "Money",
    identity: "I sell what I build, and my income doesn't depend on my hours.",
    why: "Sell websites now, turn what clients tell you into a startup, and keep every franc in view.",
    levels: [
      "120 businesses contacted; 1 client signed with a deposit; every expense noted",
      "3 clients; a fixed package and a monthly plan; 10% saved; the startup's industry chosen",
      "6 clients, 3 paying monthly; 20 problem interviews; a startup pilot used by 1 business",
      "Monthly income covers my expenses; a paying startup customer; a funding application sent",
    ],
  },
  {
    id: "people",
    name: "Relationships",
    identity: "People feel respected and better after time with me.",
    why: "Family and real friends first; be someone people are glad to know.",
    levels: [
      "One real conversation a day; I remember names and ask good questions",
      "I talk to anyone without fear and make plans with friends and family",
      "I say what I want clearly and kindly, and walk away calmly when not respected",
      "Deep friendships and a healthy relationship, or a calm and happy single life",
    ],
  },
  {
    id: "spirit",
    name: "Spirit and values",
    identity: "I live by my code, even when nobody is watching.",
    why: "Your values decide who you are under pressure.",
    levels: [
      "My code written down and reread every morning",
      "5 minutes of reflection a day; I notice when I break my code",
      "I keep my code under pressure; one act of service every week",
      "I mentor someone younger",
    ],
  },
  {
    id: "rest",
    name: "Fun, rest and environment",
    identity: "My space and my phone work for me, and I rest without guilt.",
    why: "Rest on purpose and make good habits the easy choice.",
    levels: [
      "Bed made daily; phone away during study blocks",
      "Screen time under 2 hours a day",
      "Room always clean; a weekly hobby I keep",
      "My space and phone make focus automatic",
    ],
  },
] as const;

export type LifeAreaId = (typeof LIFE_AREAS)[number]["id"];
export const LIFE_AREA_IDS = LIFE_AREAS.map((a) => a.id) as LifeAreaId[];

export function lifeArea(id: string) {
  return LIFE_AREAS.find((a) => a.id === id) ?? LIFE_AREAS[0];
}

/** The plan starts with Body and Mind (exams), then Mission and Money. */
export const STARTING_FOCUS: LifeAreaId[] = ["body", "mind"];

export const DEFAULT_CODE = [
  "Mission first, women second.",
  "Stand tall, walk slow, look people in the eyes.",
  "Feel it, don't react to it.",
  "Say what you want once. Accept the answer.",
  "Never chase. Never beg.",
  "Listen more, joke less.",
  "Be honest. Never use anyone.",
  "Talk to someone new every day.",
].join("\n");

type SeedHabit = {
  area: LifeAreaId;
  title: string;
  cadence?: "day" | "week";
  target?: number;
  days?: number;
  /** Title of a timetable block that counts for this habit. */
  block?: string;
  auto?: HabitAuto;
};

/**
 * Habits that tick themselves: journal (a journal entry that day), expense (an
 * expense noted), code (handled on Today), github (a public push that day),
 * learnlog (a "what I learned" line), ship (something shipped for a project),
 * interview (a problem interview logged), reading (pages logged),
 * practice (a practice from a book done), idea (a note from a book written),
 * workout (any workout logged), strength (a strength session), run (a run),
 * conversation (someone new logged on People), contact (a call, message or
 * visit logged), challenge (the week's confidence challenge done).
 */
export type HabitAuto =
  | "journal"
  | "expense"
  | "code"
  | "github"
  | "learnlog"
  | "ship"
  | "interview"
  | "reading"
  | "practice"
  | "idea"
  | "workout"
  | "strength"
  | "run"
  | "conversation"
  | "contact"
  | "challenge";

const MON_FRI = 0b0011111;

export const SEED_HABITS: SeedHabit[] = [
  {
    area: "body",
    title: "In bed and up at my fixed times",
    block: "In bed by 22:00",
  },
  { area: "body", title: "Today's home workout", auto: "workout" },
  { area: "body", title: "Morning skin care: wash, moisturise, sunscreen" },
  { area: "body", title: "Evening skin care: wash, moisturise" },
  { area: "body", title: "About 2 litres of water, simple food" },
  { area: "body", title: "Clean clothes, groomed, standing tall" },
  {
    area: "body",
    title: "3 strength sessions",
    cadence: "week",
    target: 3,
    auto: "strength",
  },
  {
    area: "body",
    title: "The weekly run: Thursday or Sunday",
    cadence: "week",
    target: 1,
    auto: "run",
  },

  {
    area: "mind",
    title: "2 study blocks of 25 min, phone in another room",
    block: "Study",
    days: MON_FRI,
  },
  { area: "mind", title: "Review today's notes (10 min)", days: MON_FRI },
  { area: "mind", title: "Read 10 pages", block: "Read" },
  {
    area: "mind",
    title: "Evening reading: 15 pages of my book",
    auto: "reading",
  },
  {
    area: "mind",
    title: "Practise what I'm reading",
    cadence: "week",
    target: 4,
    auto: "practice",
  },
  {
    area: "mind",
    title: "Write down 3 ideas from my book",
    cadence: "week",
    target: 3,
    auto: "idea",
  },
  { area: "mind", title: "Past questions for each course", cadence: "week" },
  {
    area: "mind",
    title: "Ask one question about something I don't understand",
    cadence: "week",
  },

  {
    area: "mission",
    title: "Today's lesson (Learn AI block)",
    block: "Learn AI",
    days: MON_FRI,
  },
  {
    area: "mission",
    title: "60 min building a real project",
    block: "AI project",
  },
  { area: "mission", title: "Push my work to GitHub", auto: "github" },
  {
    area: "mission",
    title: "One line: what I learned today",
    auto: "learnlog",
  },
  {
    area: "mission",
    title: "Ship one visible thing: a demo, a feature, a video",
    cadence: "week",
    auto: "ship",
  },

  {
    area: "money",
    title: "Business block: new emails and follow-ups",
    block: "Business",
    days: MON_FRI,
  },
  { area: "money", title: "Note every expense", auto: "expense" },
  { area: "money", title: "Book one sales call", cadence: "week" },
  {
    area: "money",
    title: "Problem interviews for the startup",
    cadence: "week",
    target: 2,
    auto: "interview",
  },
  {
    area: "money",
    title: "Review where my money went, cut one expense",
    cadence: "week",
  },

  { area: "mind", title: "Journal 3 lines tonight", auto: "journal" },
  {
    area: "mind",
    title: "Brave actions: speak up, start a conversation, say no",
    cadence: "week",
    target: 3,
  },

  {
    area: "people",
    title: "One real conversation with someone new",
    auto: "conversation",
  },
  {
    area: "people",
    title: "Message or call family or a good friend",
    auto: "contact",
  },
  {
    area: "people",
    title: "This week's confidence challenge",
    cadence: "week",
    auto: "challenge",
  },
  {
    area: "people",
    title: "Time with family: help at home, eat together",
    cadence: "week",
  },

  { area: "spirit", title: "5 min of prayer, reflection or quiet thinking" },
  { area: "spirit", title: "Reread my code", auto: "code" },
  { area: "spirit", title: "One act of service", cadence: "week" },

  { area: "rest", title: "Make my bed, clean my space for 5 min" },
  {
    area: "rest",
    title: "Phone away 30 min before sleep",
    block: "Screens off",
  },
  { area: "rest", title: "Half a day of real rest", cadence: "week" },
  { area: "rest", title: "A hobby session, guilt-free", cadence: "week" },
  { area: "rest", title: "Sort my clothes for the week", cadence: "week" },
];

export type ReadingKind = "book" | "article" | "paper" | "talk";
export const READING_KINDS: { id: ReadingKind; label: string }[] = [
  { id: "book", label: "Book" },
  { id: "article", label: "Article" },
  { id: "paper", label: "Paper" },
  { id: "talk", label: "Talk" },
];

type SeedReading = {
  title: string;
  author: string;
  area: LifeAreaId;
  note: string;
  kind?: ReadingKind;
  url?: string;
};

export const SEED_BOOKS: SeedReading[] = [
  {
    title: "The Way of the Superior Man",
    author: "David Deida",
    area: "mind",
    note: "You own it",
  },
  { title: "Atomic Habits", author: "James Clear", area: "rest", note: "" },
  { title: "Models", author: "Mark Manson", area: "people", note: "" },
  {
    title: "Make It Stick",
    author: "Brown, Roediger, McDaniel",
    area: "mind",
    note: "",
  },
  {
    title: "Automate the Boring Stuff with Python",
    author: "Al Sweigart",
    area: "mission",
    note: "Free online",
  },
  {
    title: "No More Mr. Nice Guy",
    author: "Robert Glover",
    area: "mind",
    note: "",
  },
  { title: "Deep Work", author: "Cal Newport", area: "mind", note: "" },
  {
    title: "The Richest Man in Babylon",
    author: "George S. Clason",
    area: "money",
    note: "Free online",
  },
  {
    title: "Man's Search for Meaning",
    author: "Viktor Frankl",
    area: "spirit",
    note: "",
  },
  {
    title: "Meditations",
    author: "Marcus Aurelius",
    area: "spirit",
    note: "Free in older translations",
  },
  {
    title: "The Psychology of Money",
    author: "Morgan Housel",
    area: "money",
    note: "",
  },
  {
    title: "How to Win Friends and Influence People",
    author: "Dale Carnegie",
    area: "people",
    note: "",
  },

  {
    kind: "article",
    title: "Identity-Based Habits",
    author: "James Clear",
    area: "spirit",
    note: "Become the person first",
    url: "https://jamesclear.com/identity-based-habits",
  },
  {
    kind: "article",
    title: "Mark Manson's free articles on dating and relationships",
    author: "Mark Manson",
    area: "people",
    note: "Read one a week next to Models",
    url: "https://markmanson.net",
  },
  {
    kind: "talk",
    title: "You and Your Research",
    author: "Richard Hamming",
    area: "mission",
    note: "How people do great work",
  },
  {
    kind: "article",
    title: "How to Do Great Work",
    author: "Paul Graham",
    area: "mission",
    note: "",
    url: "https://paulgraham.com/greatwork.html",
  },
  {
    kind: "article",
    title: "Do Things That Don't Scale",
    author: "Paul Graham",
    area: "money",
    note: "For the driving-school sites",
    url: "https://paulgraham.com/ds.html",
  },
  {
    kind: "paper",
    title: "Attention Is All You Need",
    author: "Vaswani et al., 2017",
    area: "mission",
    note: "The transformer paper",
    url: "https://arxiv.org/abs/1706.03762",
  },
  {
    kind: "article",
    title: "A Recipe for Training Neural Networks",
    author: "Andrej Karpathy",
    area: "mission",
    note: "",
    url: "https://karpathy.github.io/2019/04/25/recipe/",
  },
];

/* ---------- mission: learning path and projects ---------- */

const MON_WED_FRI = 0b0010101;
const TUE_THU = 0b0001010;

export type SeedCourse = {
  title: string;
  provider: string;
  kind: "course" | "book";
  url: string;
  unit: string;
  total: number;
  /** Title of the timetable block it lives in. */
  block: string;
  days: number;
  /** Months after the plan starts: 0 = this month. */
  from: number;
  to: number;
};

/**
 * The learning path, in order. Each block takes the first unfinished item for
 * that weekday, so the ML course starts on Mon/Wed/Fri once Python is done.
 */
export const SEED_COURSES: SeedCourse[] = [
  {
    title: "CS50's Introduction to Programming with Python",
    provider: "Harvard, free",
    kind: "course",
    url: "https://cs50.harvard.edu/python/",
    unit: "lectures",
    total: 10,
    block: "Learn AI",
    days: MON_WED_FRI,
    from: 0,
    to: 1,
  },
  {
    title: "Mathematics for Machine Learning: Linear Algebra",
    provider: "Imperial College London, Coursera",
    kind: "course",
    url: "https://www.coursera.org/specializations/mathematics-machine-learning",
    unit: "modules",
    total: 5,
    block: "Learn AI",
    days: TUE_THU,
    from: 0,
    to: 1,
  },
  {
    title: "AI Engineering (Chip Huyen, O'Reilly)",
    provider: "Book: building apps on foundation models",
    kind: "book",
    url: "",
    unit: "chapters",
    total: 10,
    block: "Read",
    days: 0b1111111,
    from: 0,
    to: 2,
  },
  {
    title: "Machine Learning Specialization (Andrew Ng)",
    provider: "DeepLearning.AI and Stanford, Coursera",
    kind: "course",
    url: "https://www.coursera.org/specializations/machine-learning-introduction",
    unit: "modules",
    total: 10,
    block: "Learn AI",
    days: MON_WED_FRI,
    from: 2,
    to: 4,
  },
  {
    title: "Mathematics for Machine Learning: Multivariate Calculus",
    provider: "Imperial College London, Coursera",
    kind: "course",
    url: "https://www.coursera.org/specializations/mathematics-machine-learning",
    unit: "modules",
    total: 6,
    block: "Learn AI",
    days: TUE_THU,
    from: 2,
    to: 3,
  },
  {
    title: "Mathematics for Machine Learning: PCA",
    provider: "Imperial College London, Coursera",
    kind: "course",
    url: "https://www.coursera.org/specializations/mathematics-machine-learning",
    unit: "modules",
    total: 4,
    block: "Learn AI",
    days: TUE_THU,
    from: 4,
    to: 5,
  },
];

/** How a real project gets built: each project moves through these stages. */
export const BUILD_STAGES = [
  {
    name: "Problem",
    means: "One user and one problem, written in one sentence",
  },
  {
    name: "Smallest version",
    means: "The least that solves it, built in a week or two",
  },
  { name: "Live", means: "Deployed with a link anyone can open" },
  {
    name: "Real user",
    means: "Someone real uses it; note what they do and say",
  },
  {
    name: "Improve weekly",
    means: "One improvement a week, from what users do",
  },
  { name: "Shown", means: "README, a 2-minute demo video and a post about it" },
] as const;

export const SEED_PROJECTS = [
  {
    name: "ma_app",
    pitch: "My life app, with an Android focus blocker. I use it every day.",
    next: "README and a 2-minute demo video",
    url: "https://my-app-neon-alpha-45.vercel.app",
    stage: 4,
  },
  {
    name: "AI driving-theory tutor",
    pitch:
      "Quizzes learner drivers on French road rules and explains each wrong answer with an AI model.",
    next: "50 questions and a quiz screen",
    url: "",
    stage: 0,
  },
  {
    name: "Driving-school website",
    pitch:
      "A site for my first driving-school client: booking, prices and reviews.",
    next: "Sign the client (January)",
    url: "",
    stage: 0,
  },
];

/** Internship applications to send by the end of June. */
export const APPLICATION_GOAL = 100;
export const APPLICATIONS_PER_WEEK = 5;
