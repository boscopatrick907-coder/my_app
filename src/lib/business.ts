/** The money side: selling websites, and the vertical AI SaaS that grows out of it. Shared by server and client. */
import { addDays } from "./dates";

/** XAF is pegged to the euro. */
export const FCFA_PER_EUR = 655.957;
export const toFcfa = (eur: number) => Math.round(eur * FCFA_PER_EUR);

/* ---------- pipeline ---------- */

export const STAGES = [
  { id: "new", label: "To contact" },
  { id: "contacted", label: "Contacted" },
  { id: "replied", label: "Replied" },
  { id: "call", label: "Call" },
  { id: "proposal", label: "Proposal sent" },
  { id: "won", label: "Won" },
  { id: "delivered", label: "Delivered" },
  { id: "lost", label: "Lost" },
] as const;
export type Stage = (typeof STAGES)[number]["id"];
export const STAGE_IDS = STAGES.map((s) => s.id) as Stage[];
export const stageLabel = (id: string) =>
  STAGES.find((s) => s.id === id)?.label ?? id;

export type ContactRule = "ok" | "hold" | "never";
export const CONTACT_RULES: { id: ContactRule; label: string }[] = [
  { id: "ok", label: "Can contact" },
  { id: "hold", label: "Wait for their reply" },
  { id: "never", label: "Never contact" },
];

/** Follow-ups after the first email: day 3, then day 7. */
export const FOLLOW_UP_DAYS = [3, 7];

/** The next follow-up date after `sent` emails (0 = only the first one). Null when no more are due. */
export function nextFollowUp(
  contactedOn: string,
  followUps: number,
): string | null {
  const d = FOLLOW_UP_DAYS[followUps];
  return d === undefined ? null : addDays(contactedOn, d);
}

export const NEW_CONTACTS_PER_WEEK = 40;

/* ---------- the offer and email templates ---------- */

export type Offer = {
  name: string;
  priceEur: number | null;
  includes: string[];
  depositPct: number;
  deliveryDays: number;
  monthlyEur: number | null;
  monthlyIncludes: string;
  templates: {
    first: Template;
    day3: Template;
    day7: Template;
    proposal: Template;
  };
};
export type Template = { subject: string; body: string };
export type TemplateId = keyof Offer["templates"];

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  first: "First email",
  day3: "Follow-up, day 3",
  day7: "Last follow-up, day 7",
  proposal: "Proposal",
};

/** Outreach rules: no links and no phone number in the emails. You read and send every email yourself. */
export const DEFAULT_OFFER: Offer = {
  name: "Site pour auto-école",
  priceEur: null,
  includes: [
    "Un site rapide sur mobile : tarifs, formules, avis d'élèves",
    "Demande d'inscription ou de rendez-vous en deux clics",
    "Mise en ligne, nom de domaine et référencement Google de base",
  ],
  depositPct: 50,
  deliveryDays: 10,
  monthlyEur: null,
  monthlyIncludes:
    "Hébergement, mises à jour des tarifs et petites modifications",
  templates: {
    first: {
      subject: "Une question sur le site de {name}",
      body: [
        "Bonjour,",
        "",
        "Je m'appelle Patrick, je suis développeur web. Je crée des sites pour les auto-écoles : rapides sur mobile, avec les tarifs bien visibles et une demande d'inscription en deux clics.",
        "",
        "En regardant {name}, j'ai vu deux ou trois choses simples qui pourraient vous amener plus d'inscriptions depuis Google.",
        "",
        "Seriez-vous d'accord pour que je vous prépare une maquette gratuite de votre page d'accueil ?",
        "",
        "Bien cordialement,",
        "Patrick",
      ].join("\n"),
    },
    day3: {
      subject: "Re : Une question sur le site de {name}",
      body: [
        "Bonjour,",
        "",
        "Je me permets de revenir vers vous au sujet de mon précédent message. Je peux vous préparer une maquette gratuite de la page d'accueil de {name}, sans engagement.",
        "",
        "Est-ce que cela vous intéresse ?",
        "",
        "Bien cordialement,",
        "Patrick",
      ].join("\n"),
    },
    day7: {
      subject: "Re : Une question sur le site de {name}",
      body: [
        "Bonjour,",
        "",
        "Dernier message de ma part : si un nouveau site n'est pas d'actualité pour {name}, je comprends tout à fait. Si vous voulez la maquette plus tard, il suffit de répondre à cet e-mail.",
        "",
        "Bonne continuation,",
        "Patrick",
      ].join("\n"),
    },
    proposal: {
      subject: "Votre nouveau site : proposition pour {name}",
      body: [
        "Bonjour,",
        "",
        "Merci pour notre échange. Voici ma proposition pour {name} :",
        "",
        "{includes}",
        "",
        "Prix : {price} €, dont {deposit} % à la commande et le reste à la livraison.",
        "Livraison : {days} jours après l'acompte.",
        "{monthly}",
        "",
        "Si cela vous convient, je vous envoie la facture d'acompte et nous commençons cette semaine.",
        "",
        "Bien cordialement,",
        "Patrick",
      ].join("\n"),
    },
  },
};

export function offerOf(stored: unknown): Offer {
  if (!stored || typeof stored !== "object") return DEFAULT_OFFER;
  const o = stored as Partial<Offer>;
  return {
    ...DEFAULT_OFFER,
    ...o,
    templates: { ...DEFAULT_OFFER.templates, ...(o.templates ?? {}) },
  };
}

/** Which template a lead needs next, if any. */
export function templateFor(
  stage: string,
  followUps: number,
): TemplateId | null {
  if (stage === "new") return "first";
  if (stage === "contacted")
    return followUps === 0 ? "day3" : followUps === 1 ? "day7" : null;
  if (stage === "call") return "proposal";
  return null;
}

/** Fills {name}, {city}, {includes}, {price}, {deposit}, {days} and {monthly}. */
export function fillTemplate(
  t: Template,
  offer: Offer,
  lead: { name: string; city: string; valueEur: number | null },
) {
  const price = lead.valueEur ?? offer.priceEur;
  const vars: Record<string, string> = {
    name: lead.name,
    city: lead.city,
    includes: offer.includes.map((i) => `- ${i}`).join("\n"),
    price: price ? String(price) : "[prix]",
    deposit: String(offer.depositPct),
    days: String(offer.deliveryDays),
    monthly: offer.monthlyEur
      ? `En option : ${offer.monthlyIncludes.toLowerCase()} pour ${offer.monthlyEur} € par mois.`
      : "",
  };
  const fill = (s: string) =>
    s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m).replace(/\n{3,}/g, "\n\n");
  return { subject: fill(t.subject), body: fill(t.body) };
}

/** Links and phone numbers are kept out of outreach emails. */
export function breaksRules(text: string) {
  const out: string[] = [];
  if (
    /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|fr|be|ch|app|io|net|org)\b/i.test(
      text,
    )
  )
    out.push("a link");
  if (/(\+\d{2,3}[\s.-]?)?\d{2,3}([\s.-]?\d{2,3}){3,}/.test(text))
    out.push("a phone number");
  return out;
}

/* ---------- the startup path ---------- */

export const INDUSTRY_CRITERIA = [
  { id: "pain", label: "Pain", hint: "How much the problem costs them" },
  { id: "pay", label: "Pays", hint: "Already pays for software or help" },
  { id: "reach", label: "Reach", hint: "How easily you can talk to them" },
  { id: "ai", label: "AI fit", hint: "AI does the job clearly better" },
  { id: "room", label: "Room", hint: "5 = few good competitors" },
  { id: "edge", label: "Your edge", hint: "What you know or who you know" },
] as const;

export const SEED_INDUSTRIES = [
  {
    name: "Driving schools",
    note: "Your agency clients: you already talk to them every week.",
  },
  { name: "Private schools and tutoring centres", note: "" },
  { name: "Clinics and pharmacies", note: "" },
  { name: "Real-estate agencies", note: "" },
  { name: "Restaurants", note: "" },
  { name: "Accounting firms", note: "" },
];

export const interviewQuestions = [
  "What takes the most time in your week that isn't teaching or serving customers?",
  "How do you handle it today? Which tools or people do you pay for it?",
  "When did it last go wrong, and what did it cost you?",
  "If it took care of itself, would you pay a monthly fee? How much would feel fair?",
];

export type Startup = {
  oneLiner: string;
  customer: string;
  problem: string;
  solution: string;
  whyAi: string;
  whyNow: string;
  whyMe: string;
  model: string;
  competitors: string;
  deckUrl: string;
  pilots: number;
  paying: number;
  mrrEur: number;
};

export const EMPTY_STARTUP: Startup = {
  oneLiner: "",
  customer: "",
  problem: "",
  solution: "",
  whyAi: "",
  whyNow: "",
  whyMe: "",
  model: "",
  competitors: "",
  deckUrl: "",
  pilots: 0,
  paying: 0,
  mrrEur: 0,
};

export function startupOf(stored: unknown): Startup {
  return stored && typeof stored === "object"
    ? { ...EMPTY_STARTUP, ...(stored as Partial<Startup>) }
    : EMPTY_STARTUP;
}

export const STARTUP_FIELDS: {
  id: keyof Startup;
  label: string;
  hint: string;
}[] = [
  {
    id: "oneLiner",
    label: "One sentence",
    hint: "We help [customer] [do what] with [how].",
  },
  {
    id: "customer",
    label: "Customer",
    hint: "Who exactly pays, and how many of them exist",
  },
  {
    id: "problem",
    label: "Problem",
    hint: "In their words, from the interviews",
  },
  {
    id: "solution",
    label: "Solution",
    hint: "What the product does, in two sentences",
  },
  {
    id: "whyAi",
    label: "Why AI",
    hint: "What AI makes possible that wasn't before",
  },
  {
    id: "whyNow",
    label: "Why now",
    hint: "What changed: cost of models, their habits, a law…",
  },
  {
    id: "whyMe",
    label: "Why me",
    hint: "Your agency clients, your niche, what you've built",
  },
  {
    id: "model",
    label: "Business model",
    hint: "Price per month, and who signs",
  },
  {
    id: "competitors",
    label: "Competitors",
    hint: "What they use today, and why it isn't enough",
  },
];

/** Six steps from research to a fundable startup, each with a test you can check. */
export function startupSteps(x: {
  scored: number;
  interviews: number;
  s: Startup;
  fundingSent: number;
}) {
  const s = x.s;
  return [
    {
      name: "Research",
      test: "Score 5 industries",
      done: x.scored >= 5,
      progress: `${Math.min(x.scored, 5)} of 5 scored`,
    },
    {
      name: "Interviews",
      test: "Talk to 20 people in the top industry",
      done: x.interviews >= 20,
      progress: `${Math.min(x.interviews, 20)} of 20`,
    },
    {
      name: "One problem",
      test: "Write the one sentence, the customer and the problem",
      done: !!(s.oneLiner && s.customer && s.problem),
      progress:
        [s.oneLiner, s.customer, s.problem].filter(Boolean).length +
        " of 3 written",
    },
    {
      name: "Pilots",
      test: "3 businesses use a first version, free",
      done: s.pilots >= 3,
      progress: `${Math.min(s.pilots, 3)} of 3 pilots`,
    },
    {
      name: "Paying",
      test: "First paying customer",
      done: s.paying >= 1,
      progress: s.paying
        ? `${s.paying} paying, ${s.mrrEur} € a month`
        : "None yet",
    },
    {
      name: "Fundable",
      test: "A pitch deck and a first application sent",
      done: !!s.deckUrl && x.fundingSent >= 1,
      progress: `${s.deckUrl ? "Deck ready" : "No deck yet"}, ${x.fundingSent} sent`,
    },
  ];
}

/**
 * Programmes to look at once there is traction. Written from memory: amounts,
 * rules and dates change every year, so each one says to check the official site.
 */
export const SEED_FUNDING = [
  {
    name: "Tony Elumelu Foundation Entrepreneurship Programme",
    kind: "grant",
    url: "https://www.tonyelumelufoundation.org",
    what: "Training, mentoring and non-refundable seed capital for African entrepreneurs. Usually opens early in the year.",
  },
  {
    name: "Orange Corners",
    kind: "incubator",
    url: "https://www.orangecorners.com",
    what: "Incubation for young entrepreneurs in several African countries. Check whether Cameroon has a 2027 cohort.",
  },
  {
    name: "Google for Startups Accelerator: Africa",
    kind: "accelerator",
    url: "https://startup.google.com",
    what: "Equity-free accelerator for startups that already have a product and users.",
  },
  {
    name: "MEST Africa Challenge",
    kind: "competition",
    url: "https://meltwater.org",
    what: "Pitch competition for African tech startups.",
  },
  {
    name: "Y Combinator",
    kind: "accelerator",
    url: "https://www.ycombinator.com/apply",
    what: "Invests in very early startups, several batches a year. Strongest with paying customers.",
  },
];

export const FUNDING_STATUSES = [
  { id: "check", label: "To check" },
  { id: "preparing", label: "Preparing" },
  { id: "sent", label: "Sent" },
  { id: "interview", label: "Interview" },
  { id: "accepted", label: "Accepted" },
  { id: "no", label: "No" },
] as const;
