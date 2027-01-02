import { ALL_WEEKDAYS, EVERY_DAY } from "./dates";
import type { AreaId } from "./areas";

const SAT = 1 << 5;
const SUN = 1 << 6;
const t = (h: number, m = 0) => h * 60 + m;

type BlockSeed = {
  title: string;
  detail: string;
  area: AreaId;
  startMin: number;
  endMin: number;
  days: number;
  tracked?: boolean;
  focus?: boolean;
  unit?: string;
  target?: number;
};

/** The timetable every new account starts with. Everything is editable on /routine. */
export const STARTER_ROUTINE: BlockSeed[] = [
  {
    title: "Wake up",
    detail: "Water, 10 minutes of movement, no phone",
    area: "body",
    startMin: t(4),
    endMin: t(4, 10),
    days: ALL_WEEKDAYS,
  },
  {
    title: "Read",
    detail: "Every morning",
    area: "study",
    startMin: t(4, 10),
    endMin: t(4, 20),
    days: EVERY_DAY,
    unit: "pages",
    target: 10,
  },
  {
    title: "Home workout",
    detail: "Today's session is on the Body page",
    area: "body",
    startMin: t(4, 20),
    endMin: t(4, 30),
    days: EVERY_DAY,
    unit: "push-ups",
    target: 30,
  },
  {
    title: "Study",
    detail: "School: homework and revision, test myself",
    area: "study",
    startMin: t(4, 30),
    endMin: t(5, 30),
    days: ALL_WEEKDAYS,
    focus: true,
  },
  {
    title: "Learn AI",
    detail: "Today's lesson: Python, maths for ML or the ML course",
    area: "ai",
    startMin: t(5, 30),
    endMin: t(6, 30),
    days: ALL_WEEKDAYS,
    focus: true,
  },
  {
    title: "Get ready",
    detail: "Wash, breakfast, travel to school",
    area: "life",
    startMin: t(6, 30),
    endMin: t(8),
    days: ALL_WEEKDAYS,
    tracked: false,
  },
  {
    title: "Classes",
    detail: "Fully present at school",
    area: "study",
    startMin: t(8),
    endMin: t(13),
    days: ALL_WEEKDAYS,
  },
  {
    title: "Replies",
    detail: "Answer every client email, any call to Europe",
    area: "biz",
    startMin: t(13),
    endMin: t(13, 20),
    days: ALL_WEEKDAYS,
  },
  {
    title: "20-minute nap",
    detail: "After lunch",
    area: "body",
    startMin: t(13, 30),
    endMin: t(13, 50),
    days: ALL_WEEKDAYS,
  },
  {
    title: "Classes",
    detail: "Then travel home",
    area: "study",
    startMin: t(14),
    endMin: t(17, 30),
    days: ALL_WEEKDAYS,
  },
  {
    title: "Dinner and rest",
    detail: "Eat, family",
    area: "life",
    startMin: t(18),
    endMin: t(18, 30),
    days: ALL_WEEKDAYS,
    tracked: false,
  },
  {
    title: "AI project",
    detail: "Build a real project, phone away",
    area: "ai",
    startMin: t(18, 30),
    endMin: t(20),
    days: ALL_WEEKDAYS,
    focus: true,
  },
  {
    title: "Business",
    detail: "New emails Mon, Wed, Fri; follow-ups and interviews Tue, Thu",
    area: "biz",
    startMin: t(20),
    endMin: t(21),
    days: ALL_WEEKDAYS,
    unit: "emails",
    target: 8,
  },
  {
    title: "Daily review",
    detail: "Tick the day, write tomorrow's 3 priorities",
    area: "life",
    startMin: t(21),
    endMin: t(21, 30),
    days: ALL_WEEKDAYS,
  },
  {
    title: "Mind reading",
    detail: "15 pages of my book, then one line of notes",
    area: "study",
    startMin: t(21, 30),
    endMin: t(21, 50),
    days: EVERY_DAY,
    unit: "pages",
    target: 15,
  },
  {
    title: "Screens off",
    detail: "Prepare bag and clothes for tomorrow",
    area: "body",
    startMin: t(21, 50),
    endMin: t(22),
    days: ALL_WEEKDAYS,
  },
  {
    title: "In bed by 22:00",
    detail: "",
    area: "body",
    startMin: t(22),
    endMin: t(22, 15),
    days: EVERY_DAY,
  },
  {
    title: "Saturday morning",
    detail: "CA, my uncle's press, or a bigger project",
    area: "study",
    startMin: t(8),
    endMin: t(12),
    days: SAT,
    focus: true,
  },
  {
    title: "Sunday morning",
    detail: "Football, work or rest",
    area: "life",
    startMin: t(8),
    endMin: t(12),
    days: SUN,
  },
  {
    title: "Long read",
    detail: "An hour with my book, notes at the end",
    area: "study",
    startMin: t(15),
    endMin: t(16),
    days: SUN,
    unit: "pages",
    target: 40,
  },
  {
    title: "Saturday long session",
    detail: "30 minutes: warm-up, Session A and B, stretch",
    area: "body",
    startMin: t(7),
    endMin: t(7, 30),
    days: SAT,
  },
  {
    title: "Run",
    detail: "The weekly run (or Thursday, if you ran then)",
    area: "body",
    startMin: t(6, 30),
    endMin: t(7, 15),
    days: SUN,
  },
  {
    title: "Plan the week",
    detail: "Emails, learning, deadlines, any CA coming up",
    area: "life",
    startMin: t(18),
    endMin: t(18, 30),
    days: SUN,
  },
];

type GoalSeed = {
  title: string;
  why: string;
  area: AreaId;
  due: string;
  measures: {
    title: string;
    target: number;
    unit: string;
    current?: number;
    source?: string;
  }[];
  steps: string[];
};

/** Offered on an empty Goals page. `source` values refer to starter blocks by title. */
export function starterGoals(year: number): GoalSeed[] {
  return [
    {
      title: "Sign my first website clients",
      why: "Money now, freedom later",
      area: "biz",
      due: `${year}-06-30`,
      measures: [
        { title: "Paying clients", target: 5, unit: "clients" },
        {
          title: "Schools emailed or followed up",
          target: 600,
          unit: "emails",
        },
        { title: "Quotes sent", target: 15, unit: "quotes" },
      ],
      steps: [
        "Follow up the first schools I emailed",
        "Answer every reply the same day",
      ],
    },
    {
      title: "Land a remote internship",
      why: "Experience and a salary",
      area: "intern",
      due: `${year}-06-30`,
      measures: [
        { title: "Applications sent", target: 60, unit: "applications" },
        { title: "Interviews", target: 5, unit: "interviews" },
      ],
      steps: [
        "Finish my CV",
        "Write a README for each GitHub project",
        "List 20 companies that take remote interns",
      ],
    },
    {
      title: "Become an AI engineer",
      why: "Where my career is going",
      area: "ai",
      due: `${year}-12-31`,
      measures: [
        { title: "AI projects shipped", target: 3, unit: "projects" },
        {
          title: "Evenings on the AI project",
          target: 200,
          unit: "evenings",
          source: "block:AI project",
        },
      ],
      steps: [
        "Call an AI model from code",
        "Build an AI assistant for one real use case",
      ],
    },
    {
      title: "Pass my year with good grades",
      why: "My degree and my future",
      area: "study",
      due: `${year}-07-15`,
      measures: [
        { title: "CA average (out of 20)", target: 14, unit: "" },
        {
          title: "Morning study sessions",
          target: 150,
          unit: "sessions",
          source: "block:Study",
        },
      ],
      steps: ["Revise the night before every CA"],
    },
    {
      title: "Keep body and mind strong",
      why: "Ambition lasts years, not one week",
      area: "body",
      due: `${year}-12-31`,
      measures: [
        {
          title: "Pages read",
          target: 3000,
          unit: "pages",
          source: "block-sum:Read",
        },
        {
          title: "Push-ups done",
          target: 9000,
          unit: "push-ups",
          source: "block-sum:Home workout",
        },
        {
          title: "Good days (80%+ of the timetable)",
          target: 250,
          unit: "days",
          source: "good-days",
        },
      ],
      steps: [],
    },
  ];
}
