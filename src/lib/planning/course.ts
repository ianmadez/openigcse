/**
 * The course: a subject's syllabus laid out the way a school teaches it.
 *
 * Units are the syllabus's top-level topics in their official order; lessons are the objectives
 * inside them, numbered from 1. One lesson covers one objective. Nothing is invented: the order
 * and the wording come from the imported syllabus, and progress comes from the learner's own
 * events. Pure, so the planner, the learner's course page and the parent overview agree.
 */

export type CourseTopicInput = {
  code: string;
  name: string;
  sequence: number;
  subtopics: Array<{ code: string; name: string }>;
};

export type CourseObjectiveInput = {
  id: string;
  code: string;
  text: string;
  tier: string;
  commandWords: string[];
  topicCode: string;
  topicName: string;
};

export type LessonProgress = { covered: boolean; mastery: number };

export type CourseLessonStatus = "secure" | "done" | "next" | "upcoming";

export type CourseLesson = {
  number: number;
  objectiveId: string;
  objectiveCode: string;
  text: string;
  tier: string;
  commandWord: string;
  topicCode: string;
  topicName: string;
  unitCode: string;
  mastery: number;
  status: CourseLessonStatus;
};

export type CourseUnit = {
  number: number;
  code: string;
  name: string;
  lessons: CourseLesson[];
  done: number;
};

export type Course = {
  units: CourseUnit[];
  lessons: CourseLesson[];
  total: number;
  done: number;
  next: CourseLesson | null;
};

/** Mastery at or above this reads as secure, the same target the ranking engine uses. */
export const SECURE_MASTERY = 0.7;

/** A school period, used to turn weekly minutes into lessons a week. */
export const LESSON_MINUTES = 40;

export function buildCourse(input: {
  topics: CourseTopicInput[];
  objectives: CourseObjectiveInput[];
  progress: Map<string, LessonProgress>;
}): Course {
  const roots = [...input.topics].sort((left, right) => left.sequence - right.sequence);

  // Where every topic code sits: which unit, and its position inside that unit.
  const place = new Map<string, { unit: number; position: number }>();
  roots.forEach((root, unit) => {
    place.set(root.code, { unit, position: -1 });
    root.subtopics.forEach((subtopic, position) => place.set(subtopic.code, { unit, position }));
  });

  const OTHER = roots.length;
  const ordered = input.objectives
    .map((objective, index) => ({ objective, index, at: place.get(objective.topicCode) ?? { unit: OTHER, position: 0 } }))
    .sort((left, right) => left.at.unit - right.at.unit || left.at.position - right.at.position || left.index - right.index);

  let next: CourseLesson | null = null;
  let done = 0;
  const lessons: CourseLesson[] = ordered.map(({ objective, at }, index) => {
    const progress = input.progress.get(objective.id);
    const mastery = progress?.mastery ?? 0;
    const covered = Boolean(progress?.covered);
    let status: CourseLessonStatus = covered ? (mastery >= SECURE_MASTERY ? "secure" : "done") : "upcoming";
    if (covered) done += 1;

    const lesson: CourseLesson = {
      number: index + 1,
      objectiveId: objective.id,
      objectiveCode: objective.code,
      text: objective.text,
      tier: objective.tier,
      commandWord: objective.commandWords[0] ?? "",
      topicCode: objective.topicCode,
      topicName: objective.topicName,
      unitCode: roots[at.unit]?.code ?? "",
      mastery,
      status,
    };

    if (!covered && !next) {
      status = "next";
      lesson.status = status;
      next = lesson;
    }
    return lesson;
  });

  const units: CourseUnit[] = [];
  for (const [index, root] of roots.entries()) {
    const own = lessons.filter((lesson) => lesson.unitCode === root.code);
    if (own.length === 0) continue;
    units.push({ number: index + 1, code: root.code, name: root.name, lessons: own, done: own.filter(isCovered).length });
  }
  const loose = lessons.filter((lesson) => !lesson.unitCode);
  if (loose.length > 0) {
    units.push({ number: units.length + 1, code: "", name: "Other objectives", lessons: loose, done: loose.filter(isCovered).length });
  }

  return { units, lessons, total: lessons.length, done, next };
}

export function isCovered(lesson: Pick<CourseLesson, "status">) {
  return lesson.status === "done" || lesson.status === "secure";
}

/** The next lessons in order, skipping any already handed out today. */
export function nextLessons(course: Pick<Course, "lessons">, used: Set<string> = new Set(), limit = 1) {
  return course.lessons.filter((lesson) => !isCovered(lesson) && !used.has(lesson.objectiveCode)).slice(0, limit);
}

export type Pace = {
  lessonsPerWeek: number;
  remaining: number;
  /** Weeks of lessons left at the timetabled rate; null when nothing is timetabled. */
  weeksToFinish: number | null;
  /** Weeks until the exam series; null when no series is set. */
  weeksLeft: number | null;
  state: "finished" | "on-track" | "tight" | "behind" | "unknown";
  message: string;
};

/**
 * Whether the timetable gets through the course before the exam. A fifth of the remaining time
 * is kept back for revision, which is how a school plans the last term.
 */
export function coursePace(input: { total: number; done: number; weeklyMinutes: number; weeksLeft: number | null }): Pace {
  const remaining = Math.max(0, input.total - input.done);
  const lessonsPerWeek = Math.max(0, Math.round(input.weeklyMinutes / LESSON_MINUTES));
  const weeksToFinish = lessonsPerWeek > 0 ? Math.ceil(remaining / lessonsPerWeek) : null;
  const weeksLeft = input.weeksLeft;
  const base = { lessonsPerWeek, remaining, weeksToFinish, weeksLeft };

  if (input.total > 0 && remaining === 0) {
    return { ...base, state: "finished", message: "Every lesson is covered. The rest is revision." };
  }
  if (weeksToFinish === null) {
    return { ...base, state: "unknown", message: "No lessons a week are timetabled for this subject yet." };
  }
  const finish = `${remaining} lessons left, about ${weeksToFinish} ${weeksToFinish === 1 ? "week" : "weeks"} at ${lessonsPerWeek} a week`;
  if (weeksLeft === null) return { ...base, state: "unknown", message: `${finish}.` };
  if (weeksToFinish <= weeksLeft * 0.8) {
    return { ...base, state: "on-track", message: `${finish}, with time to revise before the exam.` };
  }
  if (weeksToFinish <= weeksLeft) {
    return { ...base, state: "tight", message: `${finish}. That finishes before the exam but leaves little revision time.` };
  }
  const needed = Math.ceil(remaining / Math.max(1, Math.floor(weeksLeft * 0.8)));
  return {
    ...base,
    state: "behind",
    message: `${finish}, but only ${weeksLeft} weeks remain. About ${needed} lessons a week would finish in time.`,
  };
}
