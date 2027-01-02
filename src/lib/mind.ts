/** Reading for the Mind area: shelves, the library to start with, goals and pace. Shared by server and client. */
import { addDays, daysBetween } from "./dates";

export const SHELVES = [
  { id: "communication", label: "Communication" },
  { id: "charisma", label: "Charisma" },
  { id: "relationships", label: "Relationships" },
  { id: "attraction", label: "Attraction" },
  { id: "masculinity", label: "Masculinity" },
  { id: "society", label: "Sociology and human nature" },
  { id: "success", label: "Success stories" },
  { id: "growth", label: "Personal development" },
  { id: "finance", label: "Finance" },
  { id: "business", label: "Business" },
  { id: "meaning", label: "Meaning and faith" },
  { id: "tech", label: "AI and tech" },
  { id: "other", label: "Other" },
] as const;
export type ShelfId = (typeof SHELVES)[number]["id"];
export const SHELF_IDS = SHELVES.map((s) => s.id) as ShelfId[];
export const shelfLabel = (id: string | null) =>
  SHELVES.find((s) => s.id === id)?.label ?? "Other";

/** Books to start with. Reading order for the first six months is READING_QUEUE. */
export const LIBRARY: {
  title: string;
  author: string;
  shelf: ShelfId;
  note?: string;
}[] = [
  {
    title: "How to Win Friends and Influence People",
    author: "Dale Carnegie",
    shelf: "communication",
  },
  {
    title: "Never Split the Difference",
    author: "Chris Voss",
    shelf: "communication",
    note: "Negotiation: useful for every sales call",
  },
  {
    title: "Crucial Conversations",
    author: "Patterson, Grenny, McMillan, Switzler",
    shelf: "communication",
  },
  {
    title: "The Charisma Myth",
    author: "Olivia Fox Cabane",
    shelf: "charisma",
  },
  {
    title: "Attached",
    author: "Amir Levine and Rachel Heller",
    shelf: "relationships",
  },
  {
    title: "The 5 Love Languages",
    author: "Gary Chapman",
    shelf: "relationships",
  },
  { title: "Models", author: "Mark Manson", shelf: "attraction" },
  {
    title: "The Way of the Superior Man",
    author: "David Deida",
    shelf: "masculinity",
  },
  {
    title: "No More Mr. Nice Guy",
    author: "Robert Glover",
    shelf: "masculinity",
  },
  {
    title: "King, Warrior, Magician, Lover",
    author: "Robert Moore and Douglas Gillette",
    shelf: "masculinity",
  },
  { title: "Sapiens", author: "Yuval Noah Harari", shelf: "society" },
  { title: "Influence", author: "Robert B. Cialdini", shelf: "society" },
  {
    title: "The Laws of Human Nature",
    author: "Robert Greene",
    shelf: "society",
  },
  { title: "Outliers", author: "Malcolm Gladwell", shelf: "society" },
  { title: "Shoe Dog", author: "Phil Knight", shelf: "success" },
  { title: "Long Walk to Freedom", author: "Nelson Mandela", shelf: "success" },
  { title: "Steve Jobs", author: "Walter Isaacson", shelf: "success" },
  { title: "Atomic Habits", author: "James Clear", shelf: "growth" },
  { title: "Deep Work", author: "Cal Newport", shelf: "growth" },
  { title: "Mindset", author: "Carol S. Dweck", shelf: "growth" },
  { title: "Can't Hurt Me", author: "David Goggins", shelf: "growth" },
  {
    title: "Make It Stick",
    author: "Brown, Roediger, McDaniel",
    shelf: "growth",
    note: "How to study: use it for school",
  },
  {
    title: "The Psychology of Money",
    author: "Morgan Housel",
    shelf: "finance",
  },
  {
    title: "Rich Dad Poor Dad",
    author: "Robert T. Kiyosaki",
    shelf: "finance",
  },
  {
    title: "The Richest Man in Babylon",
    author: "George S. Clason",
    shelf: "finance",
  },
  {
    title: "The Mom Test",
    author: "Rob Fitzpatrick",
    shelf: "business",
    note: "Short. How to run the startup interviews",
  },
  {
    title: "$100M Offers",
    author: "Alex Hormozi",
    shelf: "business",
    note: "How to build the website offer",
  },
  { title: "Zero to One", author: "Peter Thiel", shelf: "business" },
  { title: "The Lean Startup", author: "Eric Ries", shelf: "business" },
  {
    title: "Man's Search for Meaning",
    author: "Viktor Frankl",
    shelf: "meaning",
  },
  { title: "Meditations", author: "Marcus Aurelius", shelf: "meaning" },
];

/**
 * Twelve books for January to June, picked for what this half-year needs:
 * interviews and selling first, then money, presence and people.
 */
export const READING_QUEUE = [
  "The Mom Test",
  "How to Win Friends and Influence People",
  "$100M Offers",
  "The Psychology of Money",
  "The Charisma Myth",
  "No More Mr. Nice Guy",
  "Never Split the Difference",
  "Shoe Dog",
  "Atomic Habits",
  "Models",
  "Influence",
  "Long Walk to Freedom",
];

/** Shelf for books that existed before shelves, by title, then by life area. */
export function shelfFor(title: string, area: string): ShelfId {
  const hit = LIBRARY.find(
    (b) => b.title.toLowerCase() === title.toLowerCase(),
  );
  if (hit) return hit.shelf;
  return (
    (
      {
        mission: "tech",
        money: "finance",
        people: "communication",
        emotions: "growth",
        spirit: "meaning",
        rest: "growth",
        mind: "growth",
        body: "growth",
      } as Record<string, ShelfId>
    )[area] ?? "other"
  );
}

/** Books finished by a date: 12 by the end of June, 24 by the end of the year. */
export function bookGoal(today: string) {
  const year = today.slice(0, 4);
  const firstHalf = today <= `${year}-06-30`;
  const end = firstHalf ? `${year}-06-30` : `${year}-12-31`;
  const target = firstHalf ? 12 : 24;
  const total = daysBetween(`${year}-01-01`, end) + 1;
  const elapsed = daysBetween(`${year}-01-01`, today) + 1;
  return {
    year,
    end,
    target,
    expected: Math.floor((target * elapsed) / total),
  };
}

/**
 * Pages a day over the last 14 days (or since your first logged day, if
 * that's more recent), and when the current book ends at that pace.
 */
export function pace(logs: { day: string; pages: number }[], today: string, left: number | null) {
  const from = addDays(today, -13);
  const recent = logs.filter((l) => l.day >= from && l.day <= today);
  const first = recent.reduce((m, l) => (l.day < m ? l.day : m), today);
  const span = daysBetween(first, today) + 1;
  const total = recent.reduce((s, l) => s + l.pages, 0);
  const perDay = Math.round((total / span) * 10) / 10;
  const finish = left !== null && left > 0 && perDay > 0 ? addDays(today, Math.ceil(left / perDay)) : null;
  return { perDay, finish };
}

export const PAGES_PER_NIGHT = 15;

/** The same note all day, a different one each day. */
export function pickForDay<T>(items: T[], day: string): T | null {
  if (!items.length) return null;
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}
