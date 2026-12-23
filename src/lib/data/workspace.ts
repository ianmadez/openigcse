import { getTermAssessments, type Assessment } from "@/lib/data/assessments";
import { getEnrolledCurriculum, type SubjectCurriculum } from "@/lib/data/curriculum";
import { isoDate } from "@/lib/data/dates";
import { getLearningEvents, type LearningEvent } from "@/lib/data/events";
import { getMistakes, type Mistake } from "@/lib/data/mistakes";
import { getCheckpoints, type Checkpoint } from "@/lib/data/questions";
import { getObjectiveMastery } from "@/lib/data/mastery";
import { getRetention } from "@/lib/data/retention";
import { getSetupState } from "@/lib/data/session";
import type { TermSummary } from "@/lib/data/terms";
import { getDayPlanItems, type DayPlanItem } from "@/lib/data/timetable";
import { rankActivities, type ActivitySignal, type PlannedTask } from "@/lib/planning/nextBestActivity";

/**
 * Learner state, composed from the repositories.
 *
 * Every field comes from Postgres under the learner's own session.
 */

export type { Assessment, Checkpoint, DayPlanItem, LearningEvent, Mistake };
export type { ActivitySignal, PlannedTask };

export type Learner = {
  id: string;
  displayName: string;
  stage: string | null;
  examSeries: string | null;
  streakDays: number;
};

export type StudyTerm = TermSummary;

export type Enrollment = {
  subjectCode: string;
  subjectName: string;
  isElective: boolean;
  weeklyMinutes: number;
};

export type LessonResource = {
  objectiveCode: string;
  title: string;
  provider: string;
  youtubeVideoId: string;
  startSeconds: number;
  endSeconds: number | null;
  url: string | null;
};

export type Workspace = {
  source: "database";
  learner: Learner;
  term: StudyTerm | null;
  enrollments: Enrollment[];
  subjects: SubjectCurriculum[];
  signals: ActivitySignal[];
  planned: PlannedTask[];
  mistakes: Mistake[];
  assessments: Assessment[];
  checkpoints: Checkpoint[];
  resources: LessonResource[];
  events: LearningEvent[];
  dayPlan: DayPlanItem[];
  curriculum: { subjects: number; topics: number; objectives: number };
};

const DAY = 24 * 60 * 60 * 1000;

function emptyWorkspace(now: Date): Workspace {
  return {
    source: "database",
    learner: { id: "", displayName: "Learner", stage: null, examSeries: null, streakDays: 0 },
    term: null,
    enrollments: [],
    subjects: [],
    signals: [],
    planned: [],
    mistakes: [],
    assessments: [],
    checkpoints: [],
    resources: [],
    events: [],
    dayPlan: [],
    curriculum: { subjects: 0, topics: 0, objectives: 0 },
  };
}

function daysAgo(iso: string, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
}

/** Consecutive days ending today or yesterday that have at least one event. */
function streakFrom(events: LearningEvent[], now: Date) {
  const days = new Set(events.map((event) => event.at.slice(0, 10)));
  let streak = 0;

  for (let offset = 0; offset < 365; offset += 1) {
    const key = isoDate(-offset, now);
    if (days.has(key)) {
      streak += 1;
      continue;
    }
    if (offset === 0) continue;
    break;
  }

  return streak;
}

/**
 * One learner's world for a given day.
 *
 * `learnerId` is the profile the caller was authorised for; the running term
 * comes from the session state so a page never has to guess which one is live.
 */
export async function getLearnerWorkspace(learnerId: string | null, now: Date = new Date()): Promise<Workspace> {
  const state = await getSetupState();
  if (state.status !== "configured") return emptyWorkspace(now);

  const id = learnerId ?? state.learnerId;
  const term = state.term;

  const [subjects, mistakes, assessments, events, dayPlan, retention, masteryRows] = await Promise.all([
    getEnrolledCurriculum(id, term?.id ?? ""),
    getMistakes(id),
    getTermAssessments(term?.id ?? "", now),
    getLearningEvents(id, isoDate(-28, now)),
    getDayPlanItems(id, isoDate(0, now)),
    getRetention(id),
    getObjectiveMastery(id),
  ]);

  const objectiveCodeById = new Map<string, string>();
  for (const subject of subjects) {
    for (const objective of subject.objectives) objectiveCodeById.set(objective.id, objective.code);
  }

  const resources: LessonResource[] = [];
  for (const subject of subjects) {
    for (const resource of subject.resources) {
      if (resources.some((entry) => entry.objectiveCode === resource.objectiveCode)) continue;
      resources.push({
        objectiveCode: resource.objectiveCode,
        title: resource.title,
        provider: resource.resourceType === "YouTubeVideo" ? "YouTube" : resource.resourceType,
        youtubeVideoId: resource.youtubeVideoId ?? "",
        startSeconds: resource.startSeconds,
        endSeconds: resource.endSeconds,
        url: resource.url,
      });
    }
  }

  const checkpoints = await getCheckpoints([...objectiveCodeById.keys()], objectiveCodeById);
  // Step 4.5: the planner reads the same mastery `/progress` shows
  // (`objective_mastery()`), plus each FSRS card's due date.
  const mastery = new Map(masteryRows.items.map((row) => [row.objectiveId, row.mastery]));
  const lastEventById = new Map(
    masteryRows.items.filter((row) => row.lastEventAt).map((row) => [row.objectiveId, row.lastEventAt as string]),
  );
  const overdueById = new Map<string, number>();
  for (const card of retention) {
    if (!card.dueAt || new Date(card.dueAt).getTime() > now.getTime()) continue;
    overdueById.set(card.objectiveId, daysAgo(card.dueAt, now));
  }

  const openByObjective = new Map<string, number>();
  for (const mistake of mistakes) {
    if (mistake.status !== "open") continue;
    openByObjective.set(mistake.objectiveCode, (openByObjective.get(mistake.objectiveCode) ?? 0) + 1);
  }

  const lastStudied = new Map<string, number>();
  for (const event of events) {
    if (!event.objectiveCode) continue;
    const age = daysAgo(event.at, now);
    const seen = lastStudied.get(event.objectiveCode);
    if (seen === undefined || age < seen) lastStudied.set(event.objectiveCode, age);
  }

  const nextAssessmentBySubject = new Map<string, Assessment>();
  for (const assessment of assessments) {
    if (!assessment.subjectCode || !assessment.upcoming || assessment.kind === "homework") continue;
    const existing = nextAssessmentBySubject.get(assessment.subjectCode);
    if (!existing || existing.scheduledFor > assessment.scheduledFor) {
      nextAssessmentBySubject.set(assessment.subjectCode, assessment);
    }
  }

  const signals: ActivitySignal[] = [];

  for (const subject of subjects) {
    const assessment = nextAssessmentBySubject.get(subject.subjectCode) ?? null;

    for (const objective of subject.objectives) {
      signals.push({
        objectiveCode: objective.code,
        subjectCode: subject.subjectCode,
        subjectName: subject.subjectName,
        topicName: objective.topicName || objective.topicCode,
        objectiveText: objective.text,
        commandWord: objective.commandWords[0] ?? "Describe",
        tier: objective.tier,
        // Phase 4 replaces this with the activity's own estimate; a flat 20
        // keeps the day total honest until activities carry a per-objective
        // duration.
        minutes: 20,
        mastery: mastery.get(objective.id) ?? 0,
        openMistakes: openByObjective.get(objective.code) ?? 0,
        // Events older than the 28-day window still count, via the mastery read.
        lastStudiedDaysAgo:
          lastStudied.get(objective.code) ??
          (lastEventById.has(objective.id) ? daysAgo(lastEventById.get(objective.id)!, now) : null),
        daysUntilAssessment: assessment ? assessment.daysUntil : null,
        assessmentTitle: assessment?.title ?? null,
        hasLesson: resources.some((resource) => resource.objectiveCode === objective.code),
        reviewOverdueDays: overdueById.get(objective.id) ?? null,
      });
    }
  }

  return {
    source: "database",
    learner: {
      id,
      displayName: state.learnerName,
      stage: state.learnerStage,
      examSeries: state.examSeries,
      streakDays: streakFrom(events, now),
    },
    term,
    enrollments: subjects.map((subject) => ({
      subjectCode: subject.subjectCode,
      subjectName: subject.subjectName,
      isElective: subject.isElective,
      weeklyMinutes: subject.weeklyMinutes,
    })),
    subjects,
    signals,
    planned: rankActivities(signals, 3),
    mistakes,
    assessments,
    checkpoints,
    resources,
    events,
    dayPlan,
    curriculum: {
      subjects: subjects.length,
      topics: subjects.reduce((sum, subject) => sum + subject.counts.topics, 0),
      objectives: signals.length,
    },
  };
}

