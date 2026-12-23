import { cache } from "react";

import { getEnrolledCurriculum } from "@/lib/data/curriculum";
import { getLearningEvents } from "@/lib/data/events";
import { getObjectiveMastery } from "@/lib/data/mastery";
import { buildCourse, type CourseLesson } from "@/lib/planning/course";

export type SubjectStanding = {
  routeId: string;
  subjectCode: string;
  subjectName: string;
  lessons: CourseLesson[];
  /** Objective id to the ISO date it was last taught. Objectives not reached yet are absent. */
  taughtOn: Map<string, string>;
};

/**
 * Where the learner is in every enrolled subject: the syllabus in teaching order, and when each
 * lesson was last taught. An objective met only through questions counts from its last event, which
 * is the rule the course page and the daily plan use too.
 */
export const getStandings = cache(async (learnerId: string, termId: string): Promise<SubjectStanding[]> => {
  const [subjects, events, mastery] = await Promise.all([
    getEnrolledCurriculum(learnerId, termId),
    getLearningEvents(learnerId),
    getObjectiveMastery(learnerId),
  ]);

  const lessonOn = new Map<string, string>();
  for (const event of events) {
    // Newest first, so the first lesson seen for a code is the latest.
    if (event.kind === "lesson" && event.objectiveCode && !lessonOn.has(event.objectiveCode)) lessonOn.set(event.objectiveCode, event.at);
  }
  const progress = new Map(mastery.items.map((item) => [item.objectiveId, item]));

  return subjects.map((subject) => {
    const taughtOn = new Map<string, string>();
    for (const objective of subject.objectives) {
      const on = lessonOn.get(objective.code) ?? progress.get(objective.id)?.lastEventAt;
      if (on) taughtOn.set(objective.id, on);
    }
    const course = buildCourse({
      topics: subject.topics,
      objectives: subject.objectives,
      progress: new Map(
        subject.objectives.map((objective) => [
          objective.id,
          { covered: taughtOn.has(objective.id), mastery: progress.get(objective.id)?.mastery ?? 0 },
        ]),
      ),
    });
    return { routeId: subject.routeId, subjectCode: subject.subjectCode, subjectName: subject.subjectName, lessons: course.lessons, taughtOn };
  });
});
