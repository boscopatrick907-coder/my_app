/**
 * Life areas. The order is the chart colour order (validated categorical palette,
 * CVD-safe on adjacent pairs) — never re-order to "look nicer".
 */
export const AREAS = [
  { id: "ai", name: "AI skills", color: "var(--series-1)" },
  { id: "biz", name: "Business", color: "var(--series-2)" },
  { id: "study", name: "Studies", color: "var(--series-3)" },
  { id: "body", name: "Health", color: "var(--series-4)" },
  { id: "intern", name: "Internship", color: "var(--series-5)" },
  { id: "life", name: "Life", color: "var(--series-6)" },
] as const;

export type AreaId = (typeof AREAS)[number]["id"];

export const AREA_IDS = AREAS.map((a) => a.id) as AreaId[];

export function area(id: string) {
  return AREAS.find((a) => a.id === id) ?? AREAS[AREAS.length - 1];
}
