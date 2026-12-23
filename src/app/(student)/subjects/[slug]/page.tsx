import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, CircleDot, ExternalLink } from "lucide-react";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { LessonPlanView } from "@/components/student/LessonPlanView";
import { EmptyState, PageHeading, Panel, Status } from "@/components/ui/primitives";
import { getSubject as registrySubject } from "@/lib/curriculum/registry";
import { getCommandMeanings, getCourses } from "@/lib/data/course";
import { getSetupState } from "@/lib/data/session";
import { isCovered, type CourseLesson } from "@/lib/planning/course";
import { lessonPlan } from "@/lib/planning/lesson";
import { cn } from "@/lib/utils/cn";
import { ScrollList } from "@/components/ui/ScrollList";

export const dynamic = "force-dynamic";

const PACE_TONE = { finished: "success", "on-track": "success", tight: "warning", behind: "danger", unknown: "neutral" } as const;
const PACE_LABEL = { finished: "Course covered", "on-track": "On track", tight: "Tight", behind: "Behind", unknown: "Pace unknown" } as const;

function LessonRow({ lesson }: { lesson: CourseLesson }) {
  const covered = isCovered(lesson);
  return (
    <li className="flex gap-2.5 py-2 text-[0.8125rem] leading-relaxed">
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-semibold tabular",
          covered ? "bg-success-soft text-success-text" : lesson.status === "next" ? "bg-accent text-on-accent" : "bg-sunken text-muted",
        )}
      >
        {covered ? <Check className="size-3" strokeWidth={3} /> : lesson.number}
      </span>
      <span className="min-w-0 flex-1">
        <Link
          href={`/learn/${encodeURIComponent(lesson.objectiveCode)}`}
          className={cn("block underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line", covered ? "text-secondary" : "text-primary")}
        >
          {lesson.text}
        </Link>
        <span className="block text-caption text-muted">
          Lesson {lesson.number} · {lesson.objectiveCode}
          {lesson.tier && lesson.tier !== "Both" && lesson.tier !== "Untiered" ? ` · ${lesson.tier}` : ""}
          {covered ? ` · ${Math.round(lesson.mastery * 100)}% mastery` : ""}
        </span>
      </span>
      {lesson.status === "next" && <Status tone="accent">Next</Status>}
      {lesson.status === "secure" && <Status tone="success">Secure</Status>}
    </li>
  );
}

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const state = await getSetupState();

  if (state.status !== "configured" || !state.activeTermId) {
    return (
      <>
        <Link href="/subjects" className="mb-4 inline-flex items-center gap-1.5 text-caption font-medium text-secondary">
          <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
          All subjects
        </Link>
        {state.status === "signed-out" ? <NeedsSignIn audience="learner" /> : <NeedsSignIn />}
      </>
    );
  }

  const entry = (await getCourses(state.learnerId, state.activeTermId)).find((item) => item.subject.slug === slug);
  if (!entry) notFound();
  const { subject, course, pace } = entry;

  const outline = registrySubject(subject.subjectCode)?.syllabus_page ?? null;
  const draft = subject.versionStatus !== "active";
  const next = course.next;
  const meanings = next ? await getCommandMeanings([subject.versionId]) : new Map<string, string>();
  const resource = next ? subject.resources.find((item) => item.objectiveCode === next.objectiveCode) : undefined;
  const plan = next
    ? lessonPlan({
        subjectName: subject.subjectName,
        objectiveText: next.text,
        topicName: next.topicName,
        commandWord: next.commandWord,
        commandMeaning: meanings.get(next.commandWord.toLowerCase()) ?? null,
        minutes: 40,
        mode: "learn",
        resource: resource
          ? {
              title: resource.title,
              href:
                resource.url ??
                `https://www.youtube.com/watch?v=${resource.youtubeVideoId}&t=${resource.startSeconds}s`,
            }
          : null,
        checks: 0,
        previousLesson: course.lessons[next.number - 2]?.text ?? null,
      })
    : null;
  const percent = course.total ? Math.round((course.done / course.total) * 100) : 0;

  return (
    <>
      <Link href="/subjects" className="mb-4 inline-flex items-center gap-1.5 text-caption font-medium text-secondary">
        <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
        All subjects
      </Link>

      <PageHeading eyebrow={`${subject.subjectCode} · ${subject.routeName}`} title={subject.subjectName}>
        The course runs in syllabus order: {course.units.length} units, {course.total} lessons. Each lesson covers one
        objective, and a lesson counts once you finish it on Today.
      </PageHeading>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Status tone={PACE_TONE[pace.state]}>{PACE_LABEL[pace.state]}</Status>
        {draft && <Status tone="warning">Draft syllabus, still being checked</Status>}
        <span className="chip tabular">{subject.weeklyMinutes} min a week</span>
        {subject.targetExamSeries && <span className="chip">Exam {subject.targetExamSeries}</span>}
        {outline && (
          <a href={outline} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-caption font-medium text-accent-text">
            Official syllabus
            <ExternalLink aria-hidden="true" className="size-3" strokeWidth={2} />
          </a>
        )}
      </div>

      {course.total === 0 ? (
        <EmptyState title="No lessons yet">
          This subject is enrolled but its syllabus has not been imported. A parent imports it from the Curriculum page.
        </EmptyState>
      ) : (
        <>
          <Panel title="Where you are" className="mb-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-heading font-semibold text-primary tabular">
                {course.done} of {course.total} lessons
              </p>
              <p className="text-caption text-muted tabular">{percent}%</p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Course progress">
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-2 text-caption text-secondary">{pace.message}</p>
          </Panel>

          {next && plan && (
            <Panel title={`Next: lesson ${next.number}`} description={next.text} className="mb-4">
              <LessonPlanView plan={plan} />
              <Link href={`/learn/${encodeURIComponent(next.objectiveCode)}`} className="btn-primary pressable mt-3 w-full sm:w-auto">
                Open lesson {next.number}
              </Link>
              <p className="mt-2 text-caption text-muted">
                This lesson is put into the next {subject.subjectName} period on Today. You do not need to choose it.
              </p>
            </Panel>
          )}

          <div className="space-y-3">
            {course.units.map((unit) => {
              const current = unit.lessons.some((lesson) => lesson.status === "next");
              return (
                <details key={unit.code || "other"} className="surface group p-4" open={current}>
                  <summary className="flex cursor-pointer list-none items-center gap-2.5">
                    <span className="chip tabular">Unit {unit.number}</span>
                    <span className="min-w-0 flex-1 text-[0.9375rem] font-medium text-primary">{unit.name}</span>
                    {current && <CircleDot aria-label="Current unit" className="size-4 shrink-0 text-accent-text" strokeWidth={2} />}
                    <span className="shrink-0 text-caption text-muted tabular">
                      {unit.done}/{unit.lessons.length}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      strokeWidth={2}
                    />
                  </summary>
                  <ScrollList rows={10} label="Lessons in this unit" className="mt-2 divide-y divide-subtle">
                    {unit.lessons.map((lesson) => (
                      <LessonRow key={lesson.objectiveId} lesson={lesson} />
                    ))}
                  </ScrollList>
                </details>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
