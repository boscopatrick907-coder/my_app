import { addDays, daysBetween } from "./dates";

export { programWeek as ladderWeek, nextStart } from "./body";

export const LADDER_WEEKS = 12;

/** Circles of people, with how often to be in touch by default. */
export const CIRCLES = [
  {
    id: "family",
    label: "Family",
    everyDays: 3,
    hint: "Parents, brothers and sisters, grandparents",
  },
  {
    id: "close",
    label: "Close friends",
    everyDays: 7,
    hint: "The 3 to 5 people you'd call at 2 in the morning",
  },
  {
    id: "friend",
    label: "Friends",
    everyDays: 21,
    hint: "Classmates, neighbours, the football group",
  },
  {
    id: "network",
    label: "Network",
    everyDays: 45,
    hint: "Mentors, lecturers, developers and founders ahead of you, clients",
  },
  {
    id: "new",
    label: "New people",
    everyDays: null,
    hint: "People you met recently. Move them to a circle if you want to stay in touch.",
  },
] as const;

export type CircleId = (typeof CIRCLES)[number]["id"];
export const circleOf = (id: string) =>
  CIRCLES.find((c) => c.id === id) ?? CIRCLES[2];

export const CONTACT_KINDS = [
  { id: "call", label: "Call" },
  { id: "message", label: "Message" },
  { id: "met", label: "Saw them" },
] as const;

export const KIND_LABEL: Record<string, string> = {
  call: "Call",
  message: "Message",
  met: "Saw them",
  talk: "Talked",
  new: "Someone new",
};

/** When to be in touch next; null = no reminder. */
export function nextContact(
  p: { lastContact: string | null; everyDays: number | null },
  today: string,
) {
  if (!p.everyDays) return null;
  return p.lastContact ? addDays(p.lastContact, p.everyDays) : today;
}

export const contactDue = (
  p: { lastContact: string | null; everyDays: number | null },
  today: string,
) => {
  const n = nextContact(p, today);
  return n !== null && n <= today;
};

/** Days until the next birthday (0 = today), or null. */
export function daysToBirthday(birthday: string | null, today: string) {
  if (!birthday || !/^\d{2}-\d{2}$/.test(birthday)) return null;
  const y = Number(today.slice(0, 4));
  for (const yy of [y, y + 1]) {
    let d = `${yy}-${birthday}`;
    if (birthday === "02-29" && !isLeap(yy)) d = `${yy}-03-01`;
    if (d >= today) return daysBetween(today, d);
  }
  return null;
}
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/* ---------- confidence ladder: one challenge a week, each a little harder ---------- */

export type Challenge = {
  id: string;
  week: number;
  title: string;
  goal: string;
  how: string;
  why: string;
};

export const CHALLENGES: Challenge[] = [
  {
    id: "names",
    week: 1,
    title: "Learn 3 names",
    goal: "Learn and use the names of 3 people you don't know well.",
    how: 'Say the name back when you hear it ("Nice to meet you, Brenda"), and use it once more before you leave. Write it down after.',
    why: "Remembering a name is the cheapest way to make someone feel they matter.",
  },
  {
    id: "hello",
    week: 2,
    title: "Say hello first",
    goal: "Greet 5 people first, with eye contact: the gatekeeper, a seller, a classmate you usually pass.",
    how: 'Look up, smile, "Bonjour, ça va ?". Keep walking if that\'s all it is.',
    why: "Going first every day makes starting a conversation feel normal.",
  },
  {
    id: "questions",
    week: 3,
    title: "Two questions before you talk about yourself",
    goal: "In 3 conversations, ask at least 2 follow-up questions before you share your own story.",
    how: '"How did you get into that?", "What was the hardest part?", "What happened next?". Listen to the answer, not to your next sentence.',
    why: "People remember how interested you were, not how interesting.",
  },
  {
    id: "compliment",
    week: 4,
    title: "3 specific compliments",
    goal: "Give 3 sincere compliments about something someone did or chose.",
    how: 'Specific beats general: "Your presentation was clear, the example with the taxi fare made it click". Say it and move on, don\'t wait for anything back.',
    why: "Noticing what people do well is what charismatic people do all the time.",
  },
  {
    id: "class",
    week: 5,
    title: "Speak up in class",
    goal: "Ask or answer one question in class, out loud.",
    how: "Prepare the question before the class. Say it slowly, in a voice for the back of the room.",
    why: "Your voice in a room is a muscle. Lecturers also remember the students who ask.",
  },
  {
    id: "stranger",
    week: 6,
    title: "Talk to a stranger",
    goal: "Start one conversation with someone you don't know: in a queue, a taxi, at church, at an event.",
    how: "Comment on something you both see, then ask an open question. Leave after 2 minutes if it doesn't go anywhere: that's fine.",
    why: "Most people are glad you spoke first. You need to see that for yourself, many times.",
  },
  {
    id: "no",
    week: 7,
    title: "Say no once, without a long excuse",
    goal: "Refuse one thing you don't want to do.",
    how: "\"No, I can't this time.\" Then stop talking. A short reason is fine; a long justification isn't needed.",
    why: "A yes means something only if you can say no. It also protects your time for the mission.",
  },
  {
    id: "opinion",
    week: 8,
    title: "Give your opinion in a group",
    goal: "Say what you really think in a group discussion, even if others disagree.",
    how: '"I see it differently: …". Calm voice, one reason, then listen. You don\'t have to win.',
    why: "People follow those who say what they think, with respect.",
  },
  {
    id: "invite",
    week: 9,
    title: "Organise something",
    goal: "Invite at least 2 people to something you organise: a walk, football, a study session, a meal.",
    how: 'Pick the day, the time and the place first, then invite: "Football Saturday 16:00 at the school field, you come?"',
    why: "The one who organises becomes the centre of the group.",
  },
  {
    id: "ask",
    week: 10,
    title: "Ask for what you want",
    goal: "Ask for something you'd normally not ask for: feedback from a lecturer, a favour, a better price.",
    how: 'Ask clearly, once, and be fine with a no: "Could you tell me what I should improve in my work?"',
    why: "Closed mouths don't get fed. Sales, internships and scholarships all start with asking.",
  },
  {
    id: "hard",
    week: 11,
    title: "A hard conversation",
    goal: "Tell someone, calmly, about something that bothered you.",
    how: 'Wait until you\'re calm. "When X happened, I felt Y. Next time, could you Z?". Then listen to their side and say it back before you answer.',
    why: "Saying it calmly once beats sulking for weeks.",
  },
  {
    id: "network",
    week: 12,
    title: "Reach someone ahead of you",
    goal: "Message one person who is where you want to be: a developer, a founder, a senior student, an alumnus.",
    how: 'Short and specific: who you are in one line, one precise question, thanks. "I\'m a 2nd-year software student in Yaoundé building an AI tutor. How did you get your first internship?"',
    why: "One good mentor can save you years. Most people answer a short, specific question.",
  },
];

export const challengeFor = (week: number) =>
  CHALLENGES[Math.min(Math.max(week, 1), LADDER_WEEKS) - 1];

export const FEELS = [
  { id: "easy", label: "Easy" },
  { id: "ok", label: "Right" },
  { id: "hard", label: "Hard" },
] as const;

/* ---------- skills ---------- */

export const SKILLS: {
  id: string;
  title: string;
  points: { head: string; text: string }[];
}[] = [
  {
    id: "talk",
    title: "Start and keep a conversation",
    points: [
      {
        head: "Open",
        text: 'Comment on what you both see, or ask for a small help: "Is this the queue for …?". Then an open question.',
      },
      {
        head: "FORD",
        text: "Family, Occupation (studies, work), Recreation (what they do for fun), Dreams. Four safe directions when you don't know what to say.",
      },
      {
        head: "Go deeper",
        text: '"How did you get into that?", "What do you like most about it?", "What\'s next for you?". Follow their answer, not your list.',
      },
      {
        head: "70/30",
        text: "Let them talk 70% of the time. Nod, say back a word they used, ask about it.",
      },
      {
        head: "Leave well",
        text: '"Good talking to you, Brenda. See you in class." Ending on time is better than waiting for silence.',
      },
    ],
  },
  {
    id: "presence",
    title: "Presence",
    points: [
      {
        head: "Body",
        text: "Stand tall, shoulders down, slow movements. Look people in the eyes when they talk and when you finish a sentence.",
      },
      {
        head: "Voice",
        text: "Speak slower than feels natural and lower your pitch at the end of sentences. Pauses are fine.",
      },
      {
        head: "Attention",
        text: "Phone away and face them. Full attention is rare, and it's the core of charisma.",
      },
    ],
  },
  {
    id: "clear",
    title: "Say what you think and what you want",
    points: [
      {
        head: "I think",
        text: '"I think …", "I\'d like …", "I\'m not OK with …". Say it once, calmly, without apologising for it.',
      },
      {
        head: "No",
        text: '"No, I can\'t this time." A long excuse invites a negotiation.',
      },
      {
        head: "Ask",
        text: "Ask clearly and accept the answer. A no to a request is not a no to you.",
      },
    ],
  },
  {
    id: "conflict",
    title: "Conflict without drama",
    points: [
      {
        head: "Wait",
        text: "Angry? Wait 10 minutes before you answer, longer for a message. Never argue in a group chat.",
      },
      {
        head: "Say it",
        text: '"When X happened, I felt Y. Next time, could you Z?". About the action, never about who they are.',
      },
      {
        head: "Listen",
        text: 'Say their point back ("So for you, …") before you answer it. Most fights are two people not feeling heard.',
      },
      {
        head: "Respect",
        text: "If someone keeps disrespecting you after you've said it once: no scene, no insults. Leave calmly and spend your time elsewhere.",
      },
    ],
  },
  {
    id: "family",
    title: "Family",
    points: [
      {
        head: "Show up",
        text: "Help at home without being asked, eat together, call the grandparents. Small and regular beats big and rare.",
      },
      {
        head: "Tell them",
        text: "Share what you're building and learning. It makes them part of it.",
      },
    ],
  },
  {
    id: "dating",
    title: "Attraction and relationships",
    points: [
      {
        head: "Your life first",
        text: "Mission, body, mind, friends: a full life is what makes you attractive, and it keeps you steady whatever happens.",
      },
      {
        head: "Honest interest",
        text: "Be curious about her as a person, say clearly that you'd like to see her again. No games, no pressure.",
      },
      {
        head: "Take a no well",
        text: "A no is an answer, not a challenge. Be kind, move on, keep your dignity and hers.",
      },
      {
        head: "Respect",
        text: "Treat her the way you'd want your sister treated. Say what you want, keep your word.",
      },
    ],
  },
];
