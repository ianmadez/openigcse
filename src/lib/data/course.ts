import { cache } from "react";

import { getEnrolledCurriculum, type SubjectCurriculum } from "@/lib/data/curriculum";
import { getObjectiveMastery } from "@/lib/data/mastery";
import { buildCourse, coursePace, type Course, type Pace } from "@/lib/planning/course";
import { seriesCountdown } from "@/lib/planning/series";
import { createServerClientInstance } from "@/lib/supabase/server";

/**
 * Each enrolled subject as a course of numbered lessons, with the learner's progress and the
 * pace the timetable sets. Read on the session client like every other repository.
 */

export type SubjectCourse = {
  subject: SubjectCurriculum;
  course: Course;
  pace: Pace;
};

export const getCourses = cache(async (learnerId: string, termId: string | null, now: Date = new Date()): Promise<SubjectCourse[]> => {
  if (!learnerId || !termId) return [];
  const [subjects, mastery] = await Promise.all([getEnrolledCurriculum(learnerId, termId), getObjectiveMastery(learnerId)]);
  const progress = new Map(mastery.items.map((row) => [row.objectiveId, { covered: row.covered, mastery: row.mastery }]));

  return subjects.map((subject) => {
    const course = buildCourse({ topics: subject.topics, objectives: subject.objectives, progress });
    const countdown = seriesCountdown(subject.targetExamSeries, now);
    const pace = coursePace({
      total: course.total,
      done: course.done,
      weeklyMinutes: subject.weeklyMinutes,
      weeksLeft: countdown && !countdown.passed ? countdown.weeks : null,
    });
    return { subject, course, pace };
  });
});

/** The syllabus glossary's meaning for each command word, keyed by lower-case word. */
export async function getCommandMeanings(versionIds: string[]): Promise<Map<string, string>> {
  const meanings = new Map<string, string>();
  if (versionIds.length === 0) return meanings;
  const supabase = await createServerClientInstance();
  const { data } = await supabase.from("command_words").select("word, meaning").in("syllabus_version_id", versionIds);
  for (const row of (data ?? []) as Array<{ word: string; meaning: string }>) {
    const key = row.word.trim().toLowerCase();
    if (!meanings.has(key)) meanings.set(key, row.meaning.trim().replace(/\.$/, ""));
  }
  return meanings;
}
