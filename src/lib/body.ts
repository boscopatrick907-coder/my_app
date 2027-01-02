/** The Body area: a 12-week home program with no equipment, a weekly run, care and style. Shared by server and client. */
import { addDays, daysBetween, weekStart, weekdayIndex } from "./dates";

export type SessionId = "A" | "B" | "C" | "M" | "L" | "R" | "rest";
export type Exercise = { name: string; dose: string; how?: string };
export type Session = {
  id: SessionId;
  name: string;
  kind: "strength" | "mobility" | "long" | "run" | "rest";
  format: string;
  exercises: Exercise[];
  pushups: number;
};

export const PROGRAM_WEEKS = 12;
export const PHASES = [
  {
    name: "Foundation",
    weeks: [1, 4],
    goal: "Learn clean form. Stop each set with 2 reps left in the tank.",
  },
  {
    name: "Build",
    weeks: [5, 8],
    goal: "Harder versions, same short sessions.",
  },
  {
    name: "Strong",
    weeks: [9, 12],
    goal: "Hard versions. Test yourself in week 13.",
  },
] as const;

export const phaseOf = (week: number) => (week <= 4 ? 0 : week <= 8 ? 1 : 2);

/** Strength sessions by phase. Each fits the 10-minute morning block: 5 rounds, about 2 minutes each. */
const STRENGTH: Record<
  "A" | "B" | "C",
  {
    name: string;
    phases: [Exercise[], Exercise[], Exercise[]];
    pushups: [number, number, number];
  }
> = {
  A: {
    name: "Push and core",
    phases: [
      [
        {
          name: "Incline push-ups",
          dose: "8",
          how: "Hands on the bed or a table, body in one straight line",
        },
        {
          name: "Plank",
          dose: "30 s",
          how: "Forearms down, squeeze glutes, don't let the hips sag",
        },
      ],
      [
        {
          name: "Push-ups",
          dose: "10",
          how: "Chest close to the floor, elbows at 45°",
        },
        { name: "Plank", dose: "45 s" },
      ],
      [
        { name: "Decline push-ups", dose: "10", how: "Feet on the bed" },
        { name: "Plank with shoulder taps", dose: "60 s" },
      ],
    ],
    pushups: [40, 50, 50],
  },
  B: {
    name: "Legs and glutes",
    phases: [
      [
        {
          name: "Squats",
          dose: "12",
          how: "Heels down, knees follow the toes, sit back and down",
        },
        {
          name: "Glute bridges",
          dose: "12",
          how: "Squeeze at the top for a second",
        },
      ],
      [
        {
          name: "Split squats",
          dose: "8 each leg",
          how: "Back knee almost touches the floor",
        },
        { name: "Single-leg glute bridges", dose: "8 each leg" },
      ],
      [
        {
          name: "Bulgarian split squats",
          dose: "10 each leg",
          how: "Back foot on the bed",
        },
        { name: "Jump squats", dose: "10", how: "Land softly" },
      ],
    ],
    pushups: [0, 0, 0],
  },
  C: {
    name: "Full body",
    phases: [
      [
        { name: "Push-ups (knees down if needed)", dose: "6" },
        { name: "Reverse lunges", dose: "5 each leg" },
        {
          name: "Superman hold",
          dose: "20 s",
          how: "Lying on your front, lift arms and legs",
        },
      ],
      [
        { name: "Burpees", dose: "6" },
        {
          name: "Pike push-ups",
          dose: "6",
          how: "Hips high, head towards the floor: works the shoulders",
        },
        { name: "Hollow hold", dose: "20 s" },
      ],
      [
        { name: "Burpees", dose: "10" },
        { name: "Pike push-ups", dose: "10" },
        { name: "Mountain climbers", dose: "30 s" },
      ],
    ],
    pushups: [24, 30, 50],
  },
};

const MOBILITY: Exercise[] = [
  { name: "Cat-cow", dose: "10 slow" },
  { name: "Deep squat hold", dose: "60 s", how: "Hold a door frame if needed" },
  { name: "Hip flexor stretch", dose: "45 s each side" },
  { name: "Side plank", dose: "20 s each side" },
  { name: "Shoulder circles and arm swings", dose: "60 s" },
  { name: "Dead bug", dose: "10 slow" },
];

/** One run a week: from run-walk to 30 minutes without stopping. 5 minutes of brisk walking before and after. */
export const RUN_PLAN = [
  "8 × (run 1 min, walk 2 min)",
  "8 × (run 1½ min, walk 1½ min)",
  "6 × (run 2 min, walk 1½ min)",
  "5 × (run 3 min, walk 1½ min)",
  "4 × (run 5 min, walk 2 min)",
  "3 × (run 8 min, walk 2 min)",
  "2 × (run 12 min, walk 2 min)",
  "Run 20 min, easy",
  "Run 22 min, easy",
  "Run 25 min, easy",
  "Run 28 min, easy",
  "Run 30 min, or 5 km: your test",
];

export const runFor = (week: number) =>
  RUN_PLAN[Math.min(Math.max(week, 1), RUN_PLAN.length) - 1];

/** The session for a day: strength Mon, Wed, Fri; mobility Tue and Thu; a long session Saturday; the run Thursday or Sunday. */
export function sessionFor(day: string, week: number, runDay: string): Session {
  const w = weekdayIndex(day);
  const ph = phaseOf(Math.min(week, PROGRAM_WEEKS));
  const strength = (id: "A" | "B" | "C"): Session => ({
    id,
    name: `Session ${id}: ${STRENGTH[id].name}`,
    kind: "strength",
    format: "5 rounds. Rest until the next 2 minutes start.",
    exercises: STRENGTH[id].phases[ph],
    pushups: STRENGTH[id].pushups[ph],
  });
  const run: Session = {
    id: "R",
    name: "The weekly run",
    kind: "run",
    format: "Walk briskly 5 min, then:",
    exercises: [
      {
        name: runFor(week),
        dose: "",
        how: "Talking pace: if you can't say a sentence, slow down",
      },
      { name: "Walk and stretch", dose: "5 min" },
    ],
    pushups: 0,
  };
  if (w === 0) return strength("A");
  if (w === 2) return strength("B");
  if (w === 4) return strength("C");
  if (w === 3 && runDay === "thu") return run;
  if (w === 6)
    return runDay === "sun"
      ? run
      : {
          id: "rest",
          name: "Rest day",
          kind: "rest",
          format: "A walk and 5 minutes of stretching.",
          exercises: [],
          pushups: 0,
        };
  if (w === 5)
    return {
      id: "L",
      name: "Saturday long session",
      kind: "long",
      format:
        "30 minutes at 07:00: 5 min warm-up, Session A, then Session B, 5 min stretch.",
      exercises: [...STRENGTH.A.phases[ph], ...STRENGTH.B.phases[ph]],
      pushups: STRENGTH.A.pushups[ph],
    };
  return {
    id: "M",
    name: "Mobility and core",
    kind: "mobility",
    format: "Once through, slowly. Breathe.",
    exercises: MOBILITY,
    pushups: 0,
  };
}

/** Week of the program (1-based) for a day; 0 before it starts. */
export function programWeek(start: string | null, day: string) {
  if (!start || day < start) return 0;
  return Math.floor(daysBetween(start, day) / 7) + 1;
}

/** The Monday a new program starts: this week's on Monday to Wednesday, else next week's. */
export function nextStart(today: string) {
  const mon = weekStart(today);
  return weekdayIndex(today) <= 2 ? mon : addDays(mon, 7);
}

export const TEST_WEEKS = [1, 5, 9, 13];

export const FEELS = [
  { id: "easy", label: "Easy" },
  { id: "ok", label: "Right" },
  { id: "hard", label: "Too hard" },
] as const;

/* ---------- care ---------- */

export const CARE_ROUTINE = {
  morning: [
    {
      step: "Wash your face",
      how: "Water or a gentle cleanser. No bar soap on the face: it dries the skin.",
    },
    {
      step: "Moisturise",
      how: "A light, non-comedogenic moisturiser, even if your skin is oily.",
    },
    {
      step: "Sunscreen, SPF 30 or more",
      how: "Dark skin still burns and gets dark marks. Pick one that leaves no white cast.",
    },
  ],
  evening: [
    {
      step: "Wash off the day",
      how: "Sweat, dust and sunscreen. Gentle cleanser, lukewarm water.",
    },
    {
      step: "Moisturise",
      how: "Same moisturiser. Lips too: a plain lip balm.",
    },
  ],
  rules: [
    "Never use skin-lightening creams. Many sold in markets contain mercury or strong steroids that damage the skin and the body.",
    "Don't pick or squeeze spots: on dark skin the marks can last months.",
    "Shave with the grain, with a trimmer or a single blade, without stretching the skin: fewer razor bumps.",
    "Change your pillowcase every week and keep your phone screen clean.",
    "If acne hurts or doesn't get better after 2 months of this, see a doctor or a dermatologist.",
  ],
};

export const SEED_GROOMING = [
  { title: "Haircut", everyDays: 14 },
  { title: "Beard and line-up", everyDays: 7 },
  { title: "Nails", everyDays: 7 },
  { title: "Gentle exfoliation", everyDays: 4 },
  { title: "Wash sheets and pillowcase", everyDays: 7 },
  { title: "Iron the week's clothes", everyDays: 7 },
  { title: "Clean shoes", everyDays: 7 },
];

export const SEED_CARE_ITEMS = [
  { category: "Skin", name: "Gentle face cleanser" },
  { category: "Skin", name: "Light moisturiser (non-comedogenic)" },
  { category: "Skin", name: "Sunscreen SPF 30+ without white cast" },
  { category: "Skin", name: "Lip balm" },
  { category: "Grooming", name: "Beard trimmer" },
  { category: "Grooming", name: "Nail clipper" },
  { category: "Grooming", name: "Toothbrush, toothpaste and floss" },
  { category: "Grooming", name: "Deodorant" },
  { category: "Grooming", name: "A fragrance: 1 or 2 sprays, never more" },
];

/* ---------- style ---------- */

export const STYLE_RULES = [
  "Fit first: shoulder seams on your shoulders, trousers that don't pool over the shoes. A tailor fixes most things cheaply.",
  "Build on neutrals: navy, white, black, grey, olive, beige. They all go together.",
  "Three colours at most in one outfit.",
  "Clean shoes, ironed clothes. It costs nothing and people notice first.",
  "Dress one step above the room: for a client call, a shirt beats a T-shirt.",
  "Buy fewer, better pieces. Need before want.",
];

export const SEED_WARDROBE = [
  { category: "Tops", name: "3 plain fitted T-shirts: white, black, navy" },
  { category: "Tops", name: "2 polo shirts" },
  { category: "Tops", name: "White shirt" },
  { category: "Tops", name: "Light blue shirt" },
  { category: "Tops", name: "A light jacket or overshirt" },
  { category: "Bottoms", name: "Dark jeans, slim straight" },
  { category: "Bottoms", name: "Beige chinos" },
  { category: "Bottoms", name: "Black or grey trousers" },
  { category: "Shoes", name: "White leather sneakers" },
  { category: "Shoes", name: "Smart shoes: brown or black" },
  { category: "Shoes", name: "Running shoes" },
  { category: "Extras", name: "Belts: one brown, one black" },
  { category: "Extras", name: "A simple watch" },
  { category: "Extras", name: "A tailored African-print shirt for events" },
  { category: "Sport", name: "2 sets of training clothes" },
];
