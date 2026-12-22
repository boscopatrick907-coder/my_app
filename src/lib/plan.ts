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

export const LIFE_AREAS = [
  {
    id: "body",
    name: "Body",
    why: "Sleep and training power every other area, and all of it is free.",
    levels: [
      "Fixed sleep 5 nights a week; 3 workouts a week",
      "Fixed sleep every night; 30 push-ups in a row; run 2 km without stopping",
      "50 push-ups in a row; run 5 km; 5 pull-ups (park bar)",
      "Run 10 km; 10+ pull-ups; you teach the routine to a friend",
    ],
  },
  {
    id: "mind",
    name: "Mind and studies",
    why: "Your studies are your main mission this year: strong grades open every door.",
    levels: [
      "2 study blocks a day, 5 days a week",
      "4 blocks a day; test yourself instead of rereading; pass every course",
      "Top 10 in your class; classmates ask you for help",
      "Top 3 or scholarship-level grades; 12+ books read in a year",
    ],
  },
  {
    id: "mission",
    name: "Mission and coding",
    why: "Coding is your mission and your future income: build real things and finish them.",
    levels: [
      "Code 5 days a week; GitHub account; one small finished project",
      "Portfolio site online; comfortable with Git and JavaScript",
      "Life or gym app working; at least one real person using it",
      "3 finished portfolio projects; first paying client or internship",
    ],
  },
  {
    id: "money",
    name: "Money",
    why: "Track every franc, save part of everything, earn with your skills.",
    levels: [
      "Every expense tracked for 4 weeks; a simple monthly budget",
      "Save 10% of everything; earn your first FCFA from a skill",
      "One paying client or student a month; 1 month of expenses saved",
      "A steady side income; save 20%; reinvest in tools and learning",
    ],
  },
  {
    id: "emotions",
    name: "Emotions and confidence",
    why: "Confidence is earned by keeping promises to yourself; calm comes from not reacting.",
    levels: [
      "Journal every night; use the 10-minute rule",
      "A full month with no emotional texts or sulking",
      "Stay calm in conflict and say what you think, respectfully",
      "Steady under pressure; friends come to you for advice",
    ],
  },
  {
    id: "people",
    name: "Relationships",
    why: "Strong family ties and friendships first; follow your code.",
    levels: [
      "One new conversation a day for 4 weeks",
      "Start a conversation with anyone without fear; suggest a plan",
      "Clear about your intentions; walk away calmly when not respected",
      "Strong friendships and a healthy relationship, or a calm, happy single life",
    ],
  },
  {
    id: "spirit",
    name: "Spirit and values",
    why: "Your values decide who you are when nobody is watching.",
    levels: [
      "Code written down and reread daily",
      "5 min reflection every day; you notice when you break your code",
      "You keep your code under pressure; one act of service every week",
      "You mentor a younger student",
    ],
  },
  {
    id: "rest",
    name: "Fun, rest and environment",
    why: "Rest on purpose and set up your space so good habits are the easy choice.",
    levels: [
      "Bed made daily; phone away during study blocks",
      "Screen time under 2 hours a day",
      "Room always clean; a weekly hobby you keep",
      "Your space and phone are set up so focus is automatic",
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

export const SEED_BOOKS: { title: string; author: string; area: LifeAreaId; note: string }[] = [
  { title: "The Way of the Superior Man", author: "David Deida", area: "emotions", note: "You own it" },
  { title: "Atomic Habits", author: "James Clear", area: "rest", note: "Free articles on his site" },
  { title: "Models", author: "Mark Manson", area: "people", note: "Free articles on his site" },
  { title: "Make It Stick", author: "Brown, Roediger, McDaniel", area: "mind", note: "" },
  { title: "Automate the Boring Stuff with Python", author: "Al Sweigart", area: "mission", note: "Free online" },
  { title: "No More Mr. Nice Guy", author: "Robert Glover", area: "emotions", note: "" },
  { title: "Deep Work", author: "Cal Newport", area: "mind", note: "" },
  { title: "The Richest Man in Babylon", author: "George S. Clason", area: "money", note: "Free online" },
  { title: "Man's Search for Meaning", author: "Viktor Frankl", area: "spirit", note: "" },
  { title: "Meditations", author: "Marcus Aurelius", area: "spirit", note: "Free in older translations" },
  { title: "The Psychology of Money", author: "Morgan Housel", area: "money", note: "" },
  { title: "How to Win Friends and Influence People", author: "Dale Carnegie", area: "people", note: "" },
];
