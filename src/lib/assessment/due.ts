import type { SittingState } from "@/lib/assessment/builder";
import { daysBetween } from "@/lib/planning/paper";

/** Which set work is still owed, by the learner (to do) and by the parent (to set or to mark). */

export type SetWork = {
  id: string;
  title: string;
  category: string;
  state: SittingState;
  subjectCode: string | null;
  subjectName: string | null;
  scheduledDate: string | null;
};

export const isOpen = (work: Pick<SetWork, "state">) => work.state === "scheduled" || work.state === "in_progress";

/**
 * Everything the learner can do now, most urgent first: all open homework, and any quiz or test
 * whose day has come or gone. A paper still ahead waits for its day. Nothing drops off for being late.
 */
export function dueWork<T extends SetWork>(assessments: T[], today: string): Array<{ assessment: T; daysLeft: number }> {
  return assessments
    .flatMap((assessment) => {
      if (!isOpen(assessment) || !assessment.scheduledDate) return [];
      const daysLeft = daysBetween(today, assessment.scheduledDate);
      return assessment.category === "Homework" || daysLeft <= 0 ? [{ assessment, daysLeft }] : [];
    })
    .sort((left, right) => left.daysLeft - right.daysLeft || left.assessment.title.localeCompare(right.assessment.title));
}

export function dueLabel(daysLeft: number) {
  if (daysLeft < 0) return daysLeft === -1 ? "1 day late" : `${-daysLeft} days late`;
  if (daysLeft === 0) return "Due today";
  return daysLeft === 1 ? "Due tomorrow" : `Due in ${daysLeft} days`;
}

export type HomeworkRow<T extends SetWork> = {
  subjectCode: string;
  subjectName: string;
  /** On today's timetable. */
  today: boolean;
  open: Array<{ work: T; daysLeft: number }>;
  toMark: T[];
};

/**
 * The parent's homework check: one row for each subject taught today, in timetable order, then any
 * other subject with homework still out or waiting for marks.
 */
export function homeworkBoard<T extends SetWork>(
  todaysSubjects: Array<{ code: string; name: string }>,
  assessments: T[],
  today: string,
): HomeworkRow<T>[] {
  const rows = new Map<string, HomeworkRow<T>>();
  for (const subject of todaysSubjects) {
    if (!rows.has(subject.code)) rows.set(subject.code, { subjectCode: subject.code, subjectName: subject.name, today: true, open: [], toMark: [] });
  }
  for (const work of assessments) {
    if (work.category !== "Homework" || !work.subjectCode) continue;
    if (!isOpen(work) && work.state !== "handed_in") continue;
    const row = rows.get(work.subjectCode) ?? { subjectCode: work.subjectCode, subjectName: work.subjectName ?? work.subjectCode, today: false, open: [], toMark: [] };
    rows.set(work.subjectCode, row);
    if (work.state === "handed_in") row.toMark.push(work);
    else if (work.scheduledDate) row.open.push({ work, daysLeft: daysBetween(today, work.scheduledDate) });
  }
  for (const row of rows.values()) row.open.sort((left, right) => left.daysLeft - right.daysLeft);
  return [...rows.values()];
}
