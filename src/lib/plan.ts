/**
 * The Life structure plan: eight areas, four levels each, daily minimums,
 * weekly habits, the personal code and the reading list.
 */

export const LEVELS = [
  { n: 1, name: "Foundation", when: "Weeks 1–4", means: "Small daily minimums, done most days" },
  { n: 2, name: "Consistent", when: "Months 2–3", means: "Habits done without thinking" },
  { n: 3, name: "Strong", when: "Months 4–6", means: "Real, visible results" },
  { n: 4, name: "Mastery", when: "Months 6–12", means: "You can teach it to someone else" },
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
    identity: "I'm strong, rested and I take care of the body I live in.",
    why: "Sleep and training power every other area, and all of it is free.",
    levels: [
      "Fixed sleep 5 nights a week; 3 workouts a week",
      "Fixed sleep every night; 30 push-ups in a row; run 2 km without stopping",
      "50 push-ups in a row; run 5 km; 5 pull-ups",
      "Run 10 km; 10+ pull-ups; I teach the routine to a friend",
    ],
  },
  {
    id: "mind",
    name: "Mind and studies",
    identity: "I learn deeply, think clearly and finish what I study.",
    why: "Strong grades and a trained mind open every other door this year.",
    levels: [
      "2 focused study blocks a day, 5 days a week",
      "4 blocks a day; I test myself instead of rereading; I pass every course",
      "Top 10 in my class; classmates come to me for help",
      "Top 3 or scholarship-level grades; 12+ books and papers read in a year",
    ],
  },
  {
    id: "mission",
    name: "Mission and coding",
    identity: "I build real things with AI and code, and I ship them.",
    why: "Coding is the mission and the future income: build, finish, show it.",
    levels: [
      "Code 5 days a week; push to GitHub; one small project finished",
      "Portfolio online; comfortable with Git, JavaScript and Python",
      "An app with at least one real user; I can explain how an AI model works",
      "3 finished projects; a paying client or an internship",
    ],
  },
  {
    id: "money",
    name: "Money",
    identity: "I know where every franc goes and my skills pay me.",
    why: "Track every franc, save part of everything, earn with your skills.",
    levels: [
      "Every expense noted for 4 weeks; a simple monthly budget",
      "Save 10% of everything; first FCFA earned from a skill",
      "A paying client a month; one month of expenses saved",
      "Steady side income; save 20%; I reinvest in tools and learning",
    ],
  },
  {
    id: "emotions",
    name: "Emotions and confidence",
    identity: "I stay calm, keep my word to myself and act despite fear.",
    why: "Confidence comes from promises kept to yourself; calm comes from not reacting.",
    levels: [
      "Journal every night; I wait 10 minutes before reacting",
      "A full month without emotional texts or sulking",
      "Calm in conflict; I say what I think, with respect",
      "Steady under pressure; friends come to me for advice",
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
  auto?: "journal" | "expense" | "code";
};

const MON_FRI = 0b0011111;

export const SEED_HABITS: SeedHabit[] = [
  { area: "body", title: "In bed and up at my fixed times", block: "In bed by 22:00" },
  { area: "body", title: "20 min workout or brisk walk" },
  { area: "body", title: "About 2 litres of water, simple food" },
  { area: "body", title: "Clean clothes, groomed, standing tall" },
  { area: "body", title: "Workout: 3 rounds", cadence: "week", target: 3 },

  { area: "mind", title: "2 study blocks of 25 min, phone in another room", block: "Study", days: MON_FRI },
  { area: "mind", title: "Review today's notes (10 min)", days: MON_FRI },
  { area: "mind", title: "Read 10 pages", block: "Read" },
  { area: "mind", title: "Past questions for each course", cadence: "week" },
  { area: "mind", title: "Ask one question about something I don't understand", cadence: "week" },

  { area: "mission", title: "30–60 min of coding or learning to code", block: "AI project" },
  { area: "mission", title: "Push my work to GitHub" },

  { area: "money", title: "Note every expense", auto: "expense" },
  { area: "money", title: "Review where my money went, cut one expense", cadence: "week" },

  { area: "emotions", title: "Journal 3 lines tonight", auto: "journal" },
  { area: "emotions", title: "Brave actions: speak up, start a conversation, say no", cadence: "week", target: 3 },

  { area: "people", title: "One real conversation with someone new" },
  { area: "people", title: "Message or call family or a good friend" },
  { area: "people", title: "Time with family: help at home, eat together", cadence: "week" },

  { area: "spirit", title: "5 min of prayer, reflection or quiet thinking" },
  { area: "spirit", title: "Reread my code", auto: "code" },
  { area: "spirit", title: "One act of service", cadence: "week" },

  { area: "rest", title: "Make my bed, clean my space for 5 min" },
  { area: "rest", title: "Phone away 30 min before sleep", block: "Screens off" },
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

type SeedReading = { title: string; author: string; area: LifeAreaId; note: string; kind?: ReadingKind; url?: string };

export const SEED_BOOKS: SeedReading[] = [
  { title: "The Way of the Superior Man", author: "David Deida", area: "emotions", note: "You own it" },
  { title: "Atomic Habits", author: "James Clear", area: "rest", note: "" },
  { title: "Models", author: "Mark Manson", area: "people", note: "" },
  { title: "Make It Stick", author: "Brown, Roediger, McDaniel", area: "mind", note: "" },
  { title: "Automate the Boring Stuff with Python", author: "Al Sweigart", area: "mission", note: "Free online" },
  { title: "No More Mr. Nice Guy", author: "Robert Glover", area: "emotions", note: "" },
  { title: "Deep Work", author: "Cal Newport", area: "mind", note: "" },
  { title: "The Richest Man in Babylon", author: "George S. Clason", area: "money", note: "Free online" },
  { title: "Man's Search for Meaning", author: "Viktor Frankl", area: "spirit", note: "" },
  { title: "Meditations", author: "Marcus Aurelius", area: "spirit", note: "Free in older translations" },
  { title: "The Psychology of Money", author: "Morgan Housel", area: "money", note: "" },
  { title: "How to Win Friends and Influence People", author: "Dale Carnegie", area: "people", note: "" },

  { kind: "article", title: "Identity-Based Habits", author: "James Clear", area: "spirit", note: "Become the person first", url: "https://jamesclear.com/identity-based-habits" },
  { kind: "article", title: "Mark Manson's free articles on dating and relationships", author: "Mark Manson", area: "people", note: "Read one a week next to Models", url: "https://markmanson.net" },
  { kind: "talk", title: "You and Your Research", author: "Richard Hamming", area: "mission", note: "How people do great work" },
  { kind: "article", title: "How to Do Great Work", author: "Paul Graham", area: "mission", note: "", url: "https://paulgraham.com/greatwork.html" },
  { kind: "article", title: "Do Things That Don't Scale", author: "Paul Graham", area: "money", note: "For the driving-school sites", url: "https://paulgraham.com/ds.html" },
  { kind: "paper", title: "Attention Is All You Need", author: "Vaswani et al., 2017", area: "mission", note: "The transformer paper", url: "https://arxiv.org/abs/1706.03762" },
  { kind: "article", title: "A Recipe for Training Neural Networks", author: "Andrej Karpathy", area: "mission", note: "", url: "https://karpathy.github.io/2019/04/25/recipe/" },
];
