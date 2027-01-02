/** Learning-path helpers shared by the server pages and the Mission page. */
import { runsOn } from "./dates";

export type PathCourse = {
  id: string;
  title: string;
  provider: string;
  kind: string;
  url: string;
  unit: string;
  total: number;
  done: number;
  blockId: string | null;
  days: number;
  startMonth: string;
  endMonth: string;
};

/** "lectures" → "lecture", "chapters" → "chapter". */
export function singular(unit: string) {
  return unit.endsWith("s") ? unit.slice(0, -1) : unit;
}

/**
 * Today's lesson in each timetable block: the first unfinished course, in path
 * order, that lives in that block on this weekday.
 */
export function lessonsFor<C extends PathCourse>(
  courses: C[],
  day: string,
): Map<string, C> {
  const out = new Map<string, C>();
  for (const c of courses) {
    if (
      !c.blockId ||
      c.done >= c.total ||
      !runsOn(c.days, day) ||
      out.has(c.blockId)
    )
      continue;
    out.set(c.blockId, c);
  }
  return out;
}

export function lessonLabel(c: PathCourse) {
  return `${c.title}: ${singular(c.unit)} ${Math.min(c.done + 1, c.total)} of ${c.total}`;
}

/**
 * Where a course should be by `day`, as a share of its units: 0 before its
 * first month, 1 after its last, and linear in between.
 */
export function expectedShare(c: PathCourse, day: string) {
  const start = Date.parse(`${c.startMonth}-01T00:00:00Z`);
  const [y, m] = c.endMonth.split("-").map(Number);
  const end = Date.UTC(y, m, 1);
  const now = Date.parse(`${day}T12:00:00Z`);
  if (now <= start) return 0;
  if (now >= end) return 1;
  return (now - start) / (end - start);
}

/** "ahead" / "on track" / "behind", with one unit of slack. */
export function pace(
  c: PathCourse,
  day: string,
): "done" | "not started" | "on track" | "behind" {
  if (c.done >= c.total) return "done";
  const expected = expectedShare(c, day) * c.total;
  if (expected === 0) return "not started";
  return c.done + 1 >= expected ? "on track" : "behind";
}
