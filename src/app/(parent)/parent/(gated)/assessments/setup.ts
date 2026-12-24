import type { SetupSubject } from "@/components/parent/PaperSetup";
import { isOpen } from "@/lib/assessment/due";
import { mathPreview } from "@/lib/utils/math";
import type { AssessmentSummary } from "@/lib/data/assessment-builder";
import { getObjectiveRatios } from "@/lib/data/events";
import { NO_SCHOOL } from "@/lib/data/plan";
import { listQuestions } from "@/lib/data/question-bank";
import { openMistakesByObjective } from "@/lib/data/mistakes";
import { getStandings } from "@/lib/data/standing";
import type { TermSummary } from "@/lib/data/terms";
import { getOverrides } from "@/lib/data/timetable";
import { homeworkDates, longHomeworkDate, paperDate, planPaper, type PaperKind } from "@/lib/planning/paper";

const DAY_NUMBER: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const KINDS: PaperKind[] = ["Homework", "WeeklyQuiz", "MonthlyTest"];
/** Enough of the existing questions for the assistant to steer clear of, without swamping the prompt. */
const AVOID_LIMIT = 15;

/** Every paper the parent could set right now, already filled in, so choosing a subject is instant. */
export async function setupContext(input: {
  householdId: string;
  learnerId: string;
  term: TermSummary;
  today: string;
  assessments: AssessmentSummary[];
}) {
  const [standings, ratios, bank, overrides, mistakes] = await Promise.all([
    getStandings(input.learnerId, input.term.id),
    getObjectiveRatios(input.learnerId),
    listQuestions(input.householdId),
    getOverrides(input.householdId, input.today),
    openMistakesByObjective(input.learnerId),
  ]);
  const studyDays = input.term.studyDays.flatMap((day) => (day in DAY_NUMBER ? [DAY_NUMBER[day]!] : []));
  const daysOff = new Set(overrides.filter((override) => NO_SCHOOL.has(override.type)).map((override) => override.date));
  const questions = bank.map((question) => ({
    id: question.id,
    objectiveId: question.objective?.id ?? null,
    kind: question.kind,
    prompt: question.prompt,
    marks: question.marks,
    difficulty: question.difficulty,
    usedIn: question.usedIn,
  }));

  const subjects: SetupSubject[] = standings.map((standing) => {
    const plan = (kind: PaperKind, long: boolean) => {
      const result = planPaper({ kind, long, today: input.today, lessons: standing.lessons, taughtOn: standing.taughtOn, ratios, mistakes, bank: questions });
      const asked = new Set(result.asks.map((ask) => ask.objectiveCode));
      const askedIds = new Set(result.focus.filter((entry) => asked.has(entry.code)).map((entry) => entry.objectiveId));
      return {
        ...result,
        picked: result.picked.map((question) => ({ ...question, prompt: mathPreview(question.prompt, 160) })),
        avoid: questions
          .filter((question) => question.objectiveId && askedIds.has(question.objectiveId))
          .slice(0, AVOID_LIMIT)
          .map((question) => mathPreview(question.prompt, 120)),
      };
    };
    return {
      code: standing.subjectCode,
      name: standing.subjectName,
      plans: { Homework: plan("Homework", false), WeeklyQuiz: plan("WeeklyQuiz", false), MonthlyTest: plan("MonthlyTest", false), long: plan("Homework", true) },
      already: input.assessments
        .filter((assessment) => assessment.subjectCode === standing.subjectCode && isOpen(assessment))
        .map((assessment) => ({ id: assessment.id, title: assessment.title, category: assessment.category })),
    };
  });

  return {
    subjects,
    dates: {
      ...(Object.fromEntries(KINDS.map((kind) => [kind, paperDate(kind, input.today, studyDays, daysOff)])) as Record<PaperKind, string>),
      long: longHomeworkDate(input.today, studyDays, daysOff),
    },
    homeworkDates: homeworkDates(input.today, studyDays, daysOff),
  };
}
