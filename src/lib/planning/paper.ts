import type { CourseLesson } from "@/lib/planning/course";

/**
 * Works out a whole paper from where the learner is: what it covers, when it is due, which bank
 * questions go on it, and exactly which questions are still missing. No AI and no randomness: the
 * same progress and the same bank always give the same paper.
 */

export type PaperKind = "Homework" | "WeeklyQuiz" | "MonthlyTest";

type Recipe = {
  label: string;
  marks: number;
  minutes: number;
  /** Lessons taught in this many days are what the paper is about. */
  windowDays: number;
  recent: number;
  /** Earlier lessons brought back because they scored lowest. */
  revisit: number;
  /** Share of the marks that must be exam level, and the most that may be intro or multiple choice. */
  exam: number;
  introMax: number;
  choiceMax: number;
};

export const RECIPES: Record<PaperKind, Recipe> = {
  Homework: { label: "homework", marks: 10, minutes: 20, windowDays: 7, recent: 2, revisit: 0, exam: 0.3, introMax: 0.2, choiceMax: 0.4 },
  WeeklyQuiz: { label: "weekly quiz", marks: 20, minutes: 30, windowDays: 7, recent: 6, revisit: 2, exam: 0.4, introMax: 0.1, choiceMax: 0.4 },
  MonthlyTest: { label: "monthly assessment", marks: 40, minutes: 60, windowDays: 28, recent: 12, revisit: 4, exam: 0.5, introMax: 0.1, choiceMax: 0.25 },
};

export type PaperBankQuestion = {
  id: string;
  objectiveId: string | null;
  kind: string;
  prompt: string;
  marks: number;
  difficulty: string;
  usedIn: number;
};

/** A long homework is worth twice as much and gets longer to do. */
export const LONG_HOMEWORK = 2;

export type PaperFocus = { objectiveId: string; code: string; text: string; why: string };

export type PaperAsk = {
  objectiveCode: string;
  kind: "MCQ" | "Short answer" | "Structured";
  marks: number;
  difficulty: "Standard" | "Exam level";
};

export type PaperPlan = {
  kind: PaperKind;
  /** False when nothing in the subject has been taught yet, so the paper waits for the first lesson. */
  started: boolean;
  focus: PaperFocus[];
  picked: PaperBankQuestion[];
  pickedMarks: number;
  targetMarks: number;
  minutes: number;
  asks: PaperAsk[];
};

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const weekday = (date: string) => new Date(at(date)).getUTCDay();

export function daysBetween(from: string, to: string) {
  return Math.round((at(to) - at(from)) / DAY);
}

/**
 * Homework: the next study day. Weekly quiz: this Friday. Monthly: the last Friday of the month,
 * or of the next month once that has passed. A day off moves the paper to the study day before it.
 */
export function paperDate(kind: PaperKind, today: string, studyDays: number[], daysOff: Set<string> = new Set()): string {
  const works = (date: string) => !daysOff.has(date);

  if (kind === "Homework") {
    for (let offset = 1; offset <= 28; offset += 1) {
      const date = iso(at(today) + offset * DAY);
      if (works(date) && (studyDays.length === 0 || studyDays.includes(weekday(date)))) return date;
    }
    return iso(at(today) + DAY);
  }

  let friday = iso(at(today) + ((5 - weekday(today) + 7) % 7) * DAY);
  if (kind === "MonthlyTest") while (iso(at(friday) + 7 * DAY).slice(0, 7) === friday.slice(0, 7)) friday = iso(at(friday) + 7 * DAY);

  for (let date = friday; date >= today; date = iso(at(date) - DAY)) {
    if (works(date) && (date === friday || studyDays.length === 0 || studyDays.includes(weekday(date)))) return date;
  }
  return friday;
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * The dates a parent usually means for homework: the next two study days, Monday, and a week from
 * now. Given on a Friday, the first of them is already Monday.
 */
export function homeworkDates(today: string, studyDays: number[], daysOff: Set<string> = new Set()): Array<{ date: string; label: string }> {
  const first = paperDate("Homework", today, studyDays, daysOff);
  const dates = [first, paperDate("Homework", first, studyDays, daysOff), longHomeworkDate(today, studyDays, daysOff)];
  dates.push(paperDate("Homework", iso(at(today) + 6 * DAY), studyDays, daysOff));
  return [...new Set(dates)].sort().map((date) => {
    const away = daysBetween(today, date);
    return { date, label: away === 1 ? "Tomorrow" : away < 7 ? WEEKDAY[weekday(date)]! : `${WEEKDAY[weekday(date)]!.slice(0, 3)} ${dateFormat.format(new Date(at(date)))}` };
  });
}

/** Long homework is wanted on Monday, with at least two days to do it, or the study day after if Monday is off. */
export function longHomeworkDate(today: string, studyDays: number[], daysOff: Set<string> = new Set()): string {
  let date = iso(at(today) + 2 * DAY);
  while (weekday(date) !== 1) date = iso(at(date) + DAY);
  return paperDate("Homework", iso(at(date) - DAY), studyDays, daysOff);
}

export function paperTitle(kind: PaperKind, subjectName: string, date: string) {
  if (kind === "MonthlyTest") return `${subjectName} monthly assessment, ${new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(at(date)))}`;
  return `${subjectName} ${RECIPES[kind].label}, ${dateFormat.format(new Date(at(date)))}`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Splits marks into questions of about `size`, never leaving a one-mark scrap behind. */
function chunks(total: number, size: number): number[] {
  const parts: number[] = [];
  let left = total;
  while (left > 0) {
    const next = left <= size + 1 ? left : size;
    parts.push(next);
    left -= next;
  }
  return parts;
}

export function planPaper(input: {
  kind: PaperKind;
  long?: boolean;
  today: string;
  lessons: CourseLesson[];
  /** Objective id to the date it was last taught; absent means not taught. */
  taughtOn: Map<string, string>;
  ratios: Map<string, number>;
  /** Objective id to mistakes not yet fixed. These come back first, as questions he has not seen. */
  mistakes?: Map<string, number>;
  bank: PaperBankQuestion[];
}): PaperPlan {
  const { kind, today, lessons, taughtOn, ratios } = input;
  const slips = (lesson: CourseLesson) => input.mistakes?.get(lesson.objectiveId) ?? 0;
  const recipe = RECIPES[kind];

  const taught = lessons
    .filter((lesson) => taughtOn.has(lesson.objectiveId))
    .sort((left, right) => taughtOn.get(right.objectiveId)!.localeCompare(taughtOn.get(left.objectiveId)!) || right.number - left.number);
  const toFocus = (lesson: CourseLesson, why: string): PaperFocus => ({
    objectiveId: lesson.objectiveId,
    code: lesson.objectiveCode,
    text: lesson.text,
    why,
  });
  const taughtLabel = (lesson: CourseLesson) => `Taught ${dateFormat.format(new Date(at(taughtOn.get(lesson.objectiveId)!)))}`;

  const inWindow = taught.filter((lesson) => daysBetween(taughtOn.get(lesson.objectiveId)!, today) <= recipe.windowDays);
  // A quiet week still gets a paper, on the latest lessons there are.
  const recent = (inWindow.length > 0 ? inWindow : taught.slice(0, 2)).slice(0, recipe.recent * (input.long ? LONG_HOMEWORK : 1));
  const recentIds = new Set(recent.map((lesson) => lesson.objectiveId));
  const revisit = taught
    .filter((lesson) => !recentIds.has(lesson.objectiveId))
    .sort((left, right) => Number(slips(right) > 0) - Number(slips(left) > 0) || (ratios.get(left.objectiveId) ?? 0) - (ratios.get(right.objectiveId) ?? 0) || left.number - right.number)
    .slice(0, recipe.revisit);

  const focus = [
    ...recent.map((lesson) => toFocus(lesson, taughtLabel(lesson))),
    ...revisit.map((lesson) => {
      const ratio = ratios.get(lesson.objectiveId);
      const open = slips(lesson);
      if (open > 0) return toFocus(lesson, `${open} ${open === 1 ? "mistake" : "mistakes"} still to fix`);
      return toFocus(lesson, ratio === undefined ? "Earlier lesson, never tested" : `Earlier lesson, ${Math.round(ratio * 100)}% so far`);
    }),
  ];
  const started = focus.length > 0;
  if (!started && lessons[0]) focus.push(toFocus(lessons[0], "First lesson, not taught yet"));

  // ---- bank questions first, one objective at a time, hardest first, inside the caps
  const size = input.long ? LONG_HOMEWORK : 1;
  const target = recipe.marks * size;
  const examTarget = Math.round(target * recipe.exam);
  const easierCap = target - examTarget;
  const introCap = Math.floor(target * recipe.introMax);
  const choiceCap = Math.floor(target * recipe.choiceMax);

  const rank: Record<string, number> = { ExamLevel: 0, Standard: 1, Intro: 2 };
  const queues = focus.map((entry) =>
    input.bank
      .filter((question) => question.objectiveId === entry.objectiveId && question.usedIn === 0 && !question.prompt.endsWith("Answer it on the paper."))
      .sort(
        (left, right) =>
          (rank[left.difficulty] ?? 1) - (rank[right.difficulty] ?? 1) || right.marks - left.marks || left.id.localeCompare(right.id),
      ),
  );

  const picked: PaperBankQuestion[] = [];
  let total = 0;
  let easier = 0;
  let intro = 0;
  let choice = 0;
  const fits = (question: PaperBankQuestion) =>
    total + question.marks <= target &&
    (question.difficulty === "ExamLevel" || easier + question.marks <= easierCap) &&
    (question.difficulty !== "Intro" || intro + question.marks <= introCap) &&
    (question.kind !== "MCQ" || choice + question.marks <= choiceCap);

  for (let moved = true; moved; ) {
    moved = false;
    for (const queue of queues) {
      const index = queue.findIndex(fits);
      if (index < 0) continue;
      const [question] = queue.splice(index, 1);
      picked.push(question!);
      total += question!.marks;
      if (question!.difficulty !== "ExamLevel") easier += question!.marks;
      if (question!.difficulty === "Intro") intro += question!.marks;
      if (question!.kind === "MCQ") choice += question!.marks;
      moved = true;
    }
  }
  picked.sort(
    (left, right) =>
      (rank[right.difficulty] ?? 1) - (rank[left.difficulty] ?? 1) || left.marks - right.marks || left.id.localeCompare(right.id),
  );

  // ---- what is still missing, written down question by question
  const examMissing = Math.min(target - total, Math.max(0, examTarget - (total - easier)));
  const easierMissing = target - total - examMissing;
  const choices = Math.min(Math.max(0, choiceCap - choice), Math.floor(easierMissing / 2));
  const shapes: Array<Omit<PaperAsk, "objectiveCode">> = [
    ...Array.from({ length: choices }, () => ({ kind: "MCQ" as const, marks: 1, difficulty: "Standard" as const })),
    ...chunks(easierMissing - choices, 3).map((marks) => ({ kind: "Short answer" as const, marks, difficulty: "Standard" as const })),
    ...chunks(examMissing, 4).map((marks) => ({ kind: "Structured" as const, marks, difficulty: "Exam level" as const })),
  ];
  // Objectives with the fewest marks so far are asked about first, so the paper covers them all.
  const load = new Map(focus.map((entry) => [entry.objectiveId, 0]));
  for (const question of picked) load.set(question.objectiveId!, (load.get(question.objectiveId!) ?? 0) + question.marks);
  const asks: PaperAsk[] = [];
  if (focus.length > 0) {
    for (const shape of [...shapes].reverse()) {
      const entry = focus.reduce((least, candidate) => (load.get(candidate.objectiveId)! < load.get(least.objectiveId)! ? candidate : least));
      load.set(entry.objectiveId, load.get(entry.objectiveId)! + shape.marks);
      asks.push({ objectiveCode: entry.code, ...shape });
    }
    asks.reverse();
  }

  return { kind, started, focus, picked, pickedMarks: total, targetMarks: target, minutes: recipe.minutes * size, asks };
}

/** The lessons a question prompt should cover by default: the last few taught and the next few to come. */
export function lessonsAroundNow(lessons: CourseLesson[], taughtOn: Map<string, string>, behind = 3, ahead = 3): CourseLesson[] {
  const latest = lessons
    .filter((lesson) => taughtOn.has(lesson.objectiveId))
    .sort((left, right) => taughtOn.get(right.objectiveId)!.localeCompare(taughtOn.get(left.objectiveId)!) || right.number - left.number)
    .slice(0, behind);
  const next = lessons.filter((lesson) => !taughtOn.has(lesson.objectiveId)).slice(0, ahead);
  return [...latest, ...next].sort((left, right) => left.number - right.number);
}
