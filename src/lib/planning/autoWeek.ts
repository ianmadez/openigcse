/**
 * A first timetable and calendar a family can accept as they are.
 *
 * A parent should not have to draw thirty periods by hand. `buildWeek` lays the enrolled
 * subjects out like a school week: 40-minute periods, each subject spread across the days
 * rather than bunched, a short break after every two periods and one revision period a week.
 * `suggestTerms` proposes a three-term year from a start date. Both are starting points the
 * timetable editor and the term planner can change. Pure, no clock reads.
 */

import { LESSON_MINUTES } from "@/lib/planning/course";

export type WeekSubject = { subjectId: string; name: string; weeklyMinutes: number };

export type WeekSlot = {
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  slotType: "subject" | "break" | "revision";
  subjectId: string | null;
  title: string | null;
};

export type WeekOptions = {
  /** 1 = Monday ... 7 = Sunday. */
  days: number[];
  dayStart: number;
  /** Study minutes a day, breaks excluded; null means no cap. */
  dailyCap: number | null;
  period?: number;
  breakMinutes?: number;
  /** Periods between breaks. */
  breakEvery?: number;
  /** One revision period a week, on the last study day. */
  revision?: boolean;
};

const DEFAULT_DAY_PERIODS = 6;

export function buildWeek(subjects: WeekSubject[], options: WeekOptions): WeekSlot[] {
  const period = options.period ?? LESSON_MINUTES;
  const breakMinutes = options.breakMinutes ?? 15;
  const breakEvery = options.breakEvery ?? 2;
  const days = [...new Set(options.days)].filter((day) => day >= 1 && day <= 7).sort((a, b) => a - b);
  if (days.length === 0 || subjects.length === 0) return [];

  const perDay = options.dailyCap === null ? DEFAULT_DAY_PERIODS : Math.max(1, Math.floor(options.dailyCap / period));
  const capacity = perDay * days.length;
  const revision = options.revision !== false && capacity > subjects.length ? 1 : 0;

  // Periods each subject asks for, then scaled to fit the week, never below one.
  let wanted = subjects.map((subject) => Math.max(1, Math.round(subject.weeklyMinutes / period)));
  const room = Math.max(subjects.length, capacity - revision);
  const asked = wanted.reduce((sum, count) => sum + count, 0);
  if (asked > room) {
    wanted = wanted.map((count) => Math.max(1, Math.floor((count * room) / asked)));
  }

  // Spread each subject evenly across the days, staggered so subjects do not all start on Monday.
  const grid: string[][] = days.map(() => []);
  const order = subjects.map((subject, index) => ({ subject, count: wanted[index]! })).sort((a, b) => b.count - a.count);
  order.forEach(({ subject, count }, offset) => {
    for (let index = 0; index < count; index += 1) {
      let day = (Math.floor((index * days.length) / count) + offset) % days.length;
      // Full day: move to the least-loaded day, preferring one without this subject yet.
      if (grid[day]!.length >= perDay) {
        day = leastLoaded(grid, subject.subjectId, perDay) ?? day;
      }
      if (grid[day]!.length >= perDay) continue;
      grid[day]!.push(subject.subjectId);
    }
  });
  if (revision) {
    const last = grid.length - 1;
    const day = grid[last]!.length < perDay ? last : leastLoaded(grid, "", perDay);
    if (day !== null) grid[day]!.push("revision");
  }

  const names = new Map(subjects.map((subject) => [subject.subjectId, subject.name]));
  const slots: WeekSlot[] = [];

  grid.forEach((ids, index) => {
    const dayOfWeek = days[index]!;
    let clock = options.dayStart;
    interleave(ids).forEach((id, position) => {
      if (position > 0 && position % breakEvery === 0) {
        slots.push({ dayOfWeek, startMinutes: clock, endMinutes: clock + breakMinutes, slotType: "break", subjectId: null, title: "Break" });
        clock += breakMinutes;
      }
      const isRevision = id === "revision";
      slots.push({
        dayOfWeek,
        startMinutes: clock,
        endMinutes: clock + period,
        slotType: isRevision ? "revision" : "subject",
        subjectId: isRevision ? null : id,
        title: isRevision ? "Revision" : (names.get(id) ?? null),
      });
      clock += period;
    });
  });

  return slots.filter((slot) => slot.endMinutes <= 24 * 60);
}

function leastLoaded(grid: string[][], subjectId: string, perDay: number): number | null {
  let best: number | null = null;
  grid.forEach((ids, day) => {
    if (ids.length >= perDay) return;
    if (best === null) {
      best = day;
      return;
    }
    const current = grid[best]!;
    const score = (list: string[]) => list.length + (list.includes(subjectId) ? 100 : 0);
    if (score(ids) < score(current)) best = day;
  });
  return best;
}

/** Orders a day so the same subject is not taught twice in a row when it can be avoided. */
export function interleave(ids: string[]): string[] {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const result: string[] = [];
  while (result.length < ids.length) {
    const previous = result[result.length - 1];
    const ranked = [...counts.entries()].filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
    const pick = ranked.find(([id]) => id !== previous) ?? ranked[0]!;
    result.push(pick[0]);
    counts.set(pick[0], pick[1] - 1);
  }
  return result;
}

/**
 * Splits a week of study minutes across subjects, in whole periods, so onboarding no longer
 * hands every subject the entire week.
 */
export function shareMinutes(totalWeekly: number, subjects: number, period = LESSON_MINUTES) {
  if (subjects <= 0) return 0;
  const periods = Math.max(1, Math.round(totalWeekly / period / subjects));
  return periods * period;
}

export type SuggestedTerm = { name: string; startsOn: string; endsOn: string; midtermWeekStart: string; finalWeekStart: string };

export function addDaysIso(iso: string, days: number) {
  return addDays(iso, days);
}

function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The Monday on or after a date. */
export function mondayOnOrAfter(iso: string) {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, (8 - day) % 7);
}

/**
 * Three terms of 12, 12 and 10 weeks from the first Monday on or after `from`, with two-week
 * holidays between them, a mid-term week halfway through each term and an end-of-term week.
 */
export function suggestTerms(from: string, year: number): SuggestedTerm[] {
  const lengths = [12, 12, 10];
  let start = mondayOnOrAfter(from);
  return lengths.map((weeks, index) => {
    const endsOn = addDays(start, weeks * 7 - 3);
    const term: SuggestedTerm = {
      name: `${year} - Term ${index + 1}`,
      startsOn: start,
      endsOn,
      midtermWeekStart: addDays(start, Math.floor(weeks / 2) * 7),
      finalWeekStart: addDays(start, (weeks - 1) * 7),
    };
    start = addDays(start, (weeks + 2) * 7);
    return term;
  });
}

/** The last school day of a term that starts on `start` and runs `weeks` weeks (a Friday when it starts on a Monday). */
export function termEndFrom(start: string, weeks: number) {
  let end = addDays(start, Math.max(1, weeks) * 7 - 1);
  const day = new Date(`${end}T00:00:00Z`).getUTCDay();
  if (day === 6) end = addDays(end, -1);
  if (day === 0) end = addDays(end, -2);
  return end;
}

/** Whole weeks a term spans, counting a part week as one. */
export function termWeeks(start: string, end: string) {
  if (!start || !end || end < start) return 0;
  const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000 + 1;
  return Math.ceil(days / 7);
}

/** The Monday that starts week `n` (1-based) of a term. */
export function weekStartOf(start: string, n: number) {
  const day = new Date(`${start}T00:00:00Z`).getUTCDay();
  const monday = addDays(start, -((day + 6) % 7));
  return addDays(monday, (Math.max(1, n) - 1) * 7);
}

/** Which week of the term a date falls in (1-based), or null when outside it. */
export function weekNumberOf(start: string, date: string) {
  if (!start || !date || date < weekStartOf(start, 1)) return null;
  return Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${weekStartOf(start, 1)}T00:00:00Z`)) / (7 * 86_400_000)) + 1;
}
