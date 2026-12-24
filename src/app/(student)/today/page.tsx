import Link from "next/link";
import { safeTimeZone } from "@/lib/utils/timezone";
import { ArrowRight, CalendarClock, Clapperboard, NotebookPen } from "lucide-react";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { DayStrip } from "@/components/student/DayStrip";
import { StudyBlock } from "@/components/student/StudyBlock";
import { TodayPeriods } from "@/components/student/TodayPeriods";
import { EmptyState, PageHeading, Panel, Status } from "@/components/ui/primitives";
import { ScrollList } from "@/components/ui/ScrollList";
import { KIND_NAME } from "@/lib/assessment/builder";
import { dueLabel, dueWork } from "@/lib/assessment/due";
import { listAssessments } from "@/lib/data/assessment-builder";
import { getCommandMeanings } from "@/lib/data/course";
import { relativeDays, todayIso } from "@/lib/data/dates";
import { countReady } from "@/lib/data/mistakes";
import { generateDayPlan } from "@/lib/data/plan";
import { getCheckpoints, type Checkpoint } from "@/lib/data/questions";
import { getSetupState } from "@/lib/data/session";
import { questionsOfTheDay } from "@/lib/learning/rotate";
import { getDayPlanItems, type DayPlanItem } from "@/lib/data/timetable";
import { getLatestTrivia } from "@/lib/data/trivia";
import { getLearnerWorkspace, type Workspace } from "@/lib/data/workspace";
import { buildCourse } from "@/lib/planning/course";
import { lessonPlan, type LessonMode, type LessonPlan } from "@/lib/planning/lesson";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata = { title: "Today" };

function greeting(timezone: string | null, now: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: safeTimeZone(timezone) }).format(now),
  );
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function modeFor(item: DayPlanItem, workspace: Workspace): LessonMode {
  if (item.itemType === "review") return "review";
  if (item.reasons[0]?.startsWith("Lesson ")) return "learn";
  const signal = workspace.signals.find((entry) => entry.objectiveCode === item.objectiveCode);
  if (!signal) return "learn";
  if (signal.openMistakes > 0 || signal.reviewOverdueDays !== null) return "review";
  return signal.mastery < 0.4 ? "learn" : "practice";
}

/** A lesson plan for every period that teaches an objective, built from the syllabus. */
async function plansFor(items: DayPlanItem[], workspace: Workspace, checkpoints: Checkpoint[]): Promise<Record<string, LessonPlan>> {
  const academic = items.filter((item) => item.objectiveCode && item.itemType !== "break");
  if (academic.length === 0) return {};
  const meanings = await getCommandMeanings(workspace.subjects.map((subject) => subject.versionId));
  const order = new Map(
    workspace.subjects.map((subject) => [
      subject.subjectCode,
      buildCourse({ topics: subject.topics, objectives: subject.objectives, progress: new Map() }).lessons,
    ]),
  );

  const plans: Record<string, LessonPlan> = {};
  for (const item of academic) {
    const signal = workspace.signals.find((entry) => entry.objectiveCode === item.objectiveCode);
    if (!signal) continue;
    const lessons = order.get(signal.subjectCode) ?? [];
    const position = lessons.findIndex((lesson) => lesson.objectiveCode === item.objectiveCode);
    const resource = workspace.resources.find((entry) => entry.objectiveCode === item.objectiveCode);
    plans[item.id] = lessonPlan({
      subjectName: signal.subjectName,
      objectiveText: signal.objectiveText,
      topicName: signal.topicName,
      commandWord: signal.commandWord,
      commandMeaning: meanings.get(signal.commandWord.toLowerCase()) ?? null,
      minutes: item.plannedMinutes,
      mode: modeFor(item, workspace),
      resource: resource
        ? {
            title: resource.title,
            href: resource.url ?? `https://www.youtube.com/watch?v=${resource.youtubeVideoId}&t=${resource.startSeconds}s`,
          }
        : null,
      checks: checkpoints.filter((checkpoint) => checkpoint.objectiveCode === item.objectiveCode).length,
      previousLesson: position > 0 ? (lessons[position - 1]?.text ?? null) : null,
    });
  }
  return plans;
}

export default async function TodayPage() {
  const state = await getSetupState();
  const now = new Date();
  const dateFormat = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: state.status === "configured" ? safeTimeZone(state.timezone) : undefined,
  });

  if (state.status !== "configured") {
    return (
      <>
        <PageHeading eyebrow={dateFormat.format(now)} title="Today">
          Your lessons for the day show here once a parent has set things up.
        </PageHeading>
        <NeedsSignIn audience="learner" />
      </>
    );
  }

  const today = todayIso(now, state.timezone);
  let periods: DayPlanItem[] = [];
  let generated = 0;
  let plannedWith: Workspace | undefined;
  let noSchool: string | null = null;

  // First open of the day builds it: the timetable decides when and which subject, the course
  // decides which lesson, and the ranking engine fills revision periods.
  if (state.activeTermId) {
    const generation = await generateDayPlan({
      learnerId: state.learnerId,
      householdId: state.householdId,
      termId: state.activeTermId,
      date: today,
    }).catch(() => ({ ok: false, created: 0, carriedOver: 0, skipped: 0, workspace: undefined, reason: undefined }));
    plannedWith = generation.workspace;
    if (generation.ok && generation.reason?.startsWith("The day is marked")) noSchool = generation.reason;

    generated = (generation.created ?? 0) + (generation.skipped ?? 0) + (generation.carriedOver ?? 0);
    periods = await getDayPlanItems(state.learnerId, today);

    // Two renders can overlap (a prefetch and a navigation, or a second tab). If this render lost
    // that race the rows are there a moment later, so one retry beats an empty day.
    if (periods.length === 0 && generated > 0) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      periods = await getDayPlanItems(state.learnerId, today);
    }
  }

  const [workspace, trivia, set] = await Promise.all([
    plannedWith && generated === 0 ? Promise.resolve(plannedWith) : getLearnerWorkspace(state.learnerId),
    getLatestTrivia(3).catch(() => []),
    state.activeTermId ? listAssessments([state.activeTermId]) : Promise.resolve([]),
  ]);
  // Only today's lessons and the study queue need their questions, not the whole bank.
  const wanted = new Set([...periods.map((period) => period.objectiveCode), ...workspace.planned.map((task) => task.objectiveCode)]);
  const codeById = new Map(
    workspace.subjects.flatMap((subject) => subject.objectives.filter((objective) => wanted.has(objective.code)).map((objective) => [objective.id, objective.code] as const)),
  );
  const checkpoints = await getCheckpoints([...codeById.keys()], codeById);
  const ready = countReady(workspace.mistakes);
  const plans = await plansFor(periods, workspace, checkpoints);

  const next = workspace.assessments.find((assessment) => assessment.upcoming && assessment.kind !== "homework");
  const due = dueWork(set.filter((assessment) => !assessment.studentId || assessment.studentId === state.learnerId), today);
  const lessons = periods.filter((period) => period.itemType !== "break");
  const done = lessons.filter((period) => period.status === "done").length;
  const minutes = lessons.reduce((sum, period) => sum + period.plannedMinutes, 0);

  const summary =
    lessons.length > 0
      ? done === lessons.length
        ? `All ${lessons.length} lessons are done. Well done.`
        : `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"} today, ${minutes} minutes in all. ${done} done so far.`
      : noSchool
        ? "No lessons today."
        : "No lessons are timetabled for today.";

  return (
    <>
      <PageHeading eyebrow={dateFormat.format(now)} title={`${greeting(state.timezone, now)}, ${workspace.learner.displayName}`}>
        {summary}
      </PageHeading>

      {next && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Status tone="warning">
            <CalendarClock aria-hidden="true" className="size-3.5" strokeWidth={2} />
            {next.title} {relativeDays(next.daysUntil)}
          </Status>
        </div>
      )}

      {due.length > 0 && (
        <Panel title="Due work" description="Homework and papers to hand in. The most urgent is first." className="mb-5">
          <ScrollList rows={5} label="Due work" className="space-y-2">
            {due.map(({ assessment, daysLeft }) => (
              <li key={assessment.id}>
                <Link
                  href={`/assessments/${assessment.id}`}
                  className="pressable flex flex-wrap items-center justify-between gap-2 rounded-panel border border-subtle bg-sunken p-3"
                >
                  <span className="min-w-0">
                    <span className="block text-[0.875rem] font-medium text-primary">{assessment.title}</span>
                    <span className="block text-caption text-muted tabular">
                      {KIND_NAME[assessment.category] ?? assessment.category} - about {assessment.durationMinutes} min - {assessment.totalMarks} marks
                      {assessment.state === "in_progress" ? " - started" : ""}
                    </span>
                  </span>
                  <Status tone={daysLeft < 0 ? "danger" : daysLeft <= 1 ? "warning" : "info"}>{dueLabel(daysLeft)}</Status>
                </Link>
              </li>
            ))}
          </ScrollList>
        </Panel>
      )}

      {ready > 0 && (
        <Link
          href="/review?tab=notebook"
          className="pressable mb-5 flex flex-wrap items-center justify-between gap-2 rounded-panel border border-subtle bg-card p-3.5"
        >
          <span className="flex min-w-0 items-start gap-2.5">
            <NotebookPen aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" strokeWidth={2} />
            <span>
              <span className="block text-[0.875rem] font-medium text-primary">
                {ready} {ready === 1 ? "mistake" : "mistakes"} ready to beat
              </span>
              <span className="block text-caption text-muted">New questions on ideas you slipped on. About a minute each.</span>
            </span>
          </span>
          <ArrowRight aria-hidden="true" className="size-4 text-muted" strokeWidth={2} />
        </Link>
      )}

      <DayStrip items={periods} />

      {periods.length > 0 ? (
        <Panel
          title="Your lessons"
          description="Work down the list. Open a lesson to see its plan, press Start, then Finish when you are done."
          className="mb-5"
        >
          <TodayPeriods items={periods} resources={workspace.resources} plans={plans} />
        </Panel>
      ) : (
        <div className="mb-5">
          <EmptyState title={noSchool ? "A day off" : "Nothing timetabled today"}>
            {noSchool
              ? "Today is marked as a day off. Enjoy it."
              : "There are no periods on the timetable for today. The practice below still counts if you want to do some."}
          </EmptyState>
        </div>
      )}

      {workspace.planned.length > 0 && (
        <Panel
          title={periods.length > 0 ? "Extra practice" : "Practice"}
          description="Quick checks on what needs attention most. Optional once your lessons are done."
          className="mb-5"
        >
          <StudyBlock tasks={workspace.planned} checkpoints={[...questionsOfTheDay(checkpoints, today).values()]} resources={workspace.resources} />
        </Panel>
      )}

      {trivia.length > 0 && (
        <Panel
          title="New on Trivia"
          description="Documentaries picked for you at home."
          action={
            <Link href="/trivia" className="btn-ghost pressable">
              All
              <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
            </Link>
          }
        >
          <ul className="grid gap-3 sm:grid-cols-3">
            {trivia.map((module) => (
              <li key={module.id}>
                <Link href={`/trivia/${module.id}`} className="pressable block overflow-hidden rounded-panel border border-subtle bg-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${module.youtubeVideoId}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className="aspect-video w-full bg-sunken object-cover"
                  />
                  <span className="block p-2.5">
                    <span className="flex items-start gap-1.5 text-[0.875rem] font-medium text-primary">
                      <Clapperboard aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-accent-text" strokeWidth={2} />
                      {module.title}
                    </span>
                    <span className="mt-0.5 block text-caption text-muted">
                      {module.topicArea}
                      {module.durationMinutes ? ` · ${module.durationMinutes} min` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
