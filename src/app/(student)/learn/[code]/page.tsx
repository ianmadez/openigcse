import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, ListChecks, NotebookPen, PlayCircle } from "lucide-react";
import type { ReactNode } from "react";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { LessonCheckpoints } from "@/components/lesson/LessonCheckpoints";
import { LessonNotes } from "@/components/lesson/LessonNotes";
import { ExamQuestions } from "@/components/lesson/ExamQuestions";
import { WrittenPractice } from "@/components/lesson/WrittenPractice";
import { LessonSpine } from "@/components/lesson/LessonSpine";
import { PassageReader } from "@/components/lesson/PassageReader";
import { SandboxedVideoPlayer, YouTubeNotice } from "@/components/player/SandboxedVideoPlayer";
import { LessonPlanView } from "@/components/student/LessonPlanView";
import { StudyTimer } from "@/components/student/StudyTimer";
import { EmptyState, SubjectChip, facultyClassFor } from "@/components/ui/primitives";
import { getLessonPage } from "@/lib/data/lesson-page";
import { getSetupState } from "@/lib/data/session";
import { cn } from "@/lib/utils/cn";

export const dynamic = "force-dynamic";

const PARTS = [
  { id: "watch", label: "Watch" },
  { id: "read", label: "Read" },
  { id: "try", label: "Try" },
  { id: "check", label: "Check" },
  { id: "next", label: "Up next" },
];

function Part({ id, step, title, lead, children }: { id: string; step: number; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-subtle pt-6 first:border-t-0 first:pt-0">
      <p className="label subject-ink tabular">Part {step}</p>
      <h2 id={`${id}-title`} className="mt-1 font-display text-title font-semibold text-primary">
        {title}
      </h2>
      {lead && <div className="mt-1.5 max-w-prose text-[0.9375rem] leading-relaxed text-secondary">{lead}</div>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Missing({ children }: { children: ReactNode }) {
  return <p className="rounded-panel border border-dashed border-strong/40 px-3 py-2.5 text-caption text-muted">{children}</p>;
}

export default async function LessonRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const objectiveCode = decodeURIComponent(code);
  const state = await getSetupState();

  if (state.status !== "configured" || !state.activeTermId) {
    return state.status === "configured" ? (
      <EmptyState title="No term is running">Lessons open once a parent starts the next term.</EmptyState>
    ) : (
      <NeedsSignIn audience="learner" />
    );
  }

  const page = await getLessonPage({
    learnerId: state.learnerId,
    termId: state.activeTermId,
    householdId: state.householdId,
    objectiveCode,
  });
  if (!page) notFound();

  const { subject, unit, lesson, plan } = page;
  const searchLink = `https://www.youtube.com/results?search_query=${encodeURIComponent(`IGCSE ${subject.subjectName} ${lesson.text}`.slice(0, 160))}`;

  return (
    <div className={cn("stagger", facultyClassFor(subject.subjectCode))}>
      <Link
        href={`/subjects/${subject.slug}`}
        className="mb-4 inline-flex items-center gap-1.5 text-caption font-medium text-secondary hover:text-primary"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
        {subject.subjectName} course
      </Link>

      <header className="subject-wash -mx-4 mb-6 border-y border-subtle px-4 py-6 sm:mx-0 sm:rounded-card sm:border sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <SubjectChip code={subject.subjectCode} name={subject.subjectName} />
          <span className="chip tabular">
            Unit {unit.number} · Lesson {lesson.number} of {page.total}
          </span>
          {lesson.tier && lesson.tier !== "Untiered" && lesson.tier !== "Both" && <span className="chip">{lesson.tier}</span>}
        </div>
        <p className="mt-4 text-caption font-medium text-secondary">{lesson.topicName || unit.name}</p>
        <h1 className="mt-1 max-w-3xl font-display text-display font-semibold text-primary">{lesson.text}</h1>
        {lesson.commandWord && (
          <p className="mt-3 max-w-prose text-[0.9375rem] leading-relaxed text-secondary">
            <span className="font-semibold subject-ink">{lesson.commandWord}</span>
            {page.commandMeaning ? ` means: ${page.commandMeaning}` : " is the command word for this objective."}
          </p>
        )}
        <div className="mt-4 max-w-md">
          <StudyTimer objectiveCode={lesson.objectiveCode} plannedMinutes={40} />
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-10">
        <LessonSpine parts={PARTS} />

        <div className="min-w-0 max-w-3xl space-y-8">
          <details className="surface group p-4">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[0.875rem] font-medium text-primary">
              <ListChecks aria-hidden="true" className="size-4 text-muted" strokeWidth={2} />
              Lesson plan
              <span className="text-caption font-normal text-muted">{plan.goal}</span>
            </summary>
            <LessonPlanView plan={plan} className="mt-3" />
          </details>

          <Part id="watch" step={1} title="Watch" lead="Pause to jot down anything new.">
            {page.videos.length > 0 ? (
              <div className="space-y-4">
                {page.videos.slice(0, 2).map((video) => (
                  <figure key={video.id} className="space-y-2">
                    <SandboxedVideoPlayer
                      videoId={video.youtubeVideoId!}
                      title={video.title}
                      startSeconds={video.startSeconds}
                      endSeconds={video.endSeconds}
                      className="aspect-video w-full overflow-hidden rounded-card border border-subtle bg-inset shadow-card"
                    />
                    <figcaption className="text-caption text-muted">{video.title}</figcaption>
                  </figure>
                ))}
                <YouTubeNotice className="text-caption text-muted" />
              </div>
            ) : (
              <Missing>
                No video is attached to this lesson yet.{" "}
                <a href={searchLink} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-accent-text underline">
                  Search YouTube
                  <ExternalLink aria-hidden="true" className="size-3" strokeWidth={2} />
                </a>
              </Missing>
            )}
          </Part>

          <Part id="read" step={2} title="Read" lead="Notes first, then your textbook.">
            <div className="space-y-5">
              {page.note && <LessonNotes note={page.note} />}
              {page.read.length > 0 ? (
                <div>
                  {page.note && <p className="label mb-2">From your books</p>}
                  <PassageReader passages={page.read} label="Textbook passages for this lesson" />
                </div>
              ) : (
                !page.note && <Missing>No notes or textbook pages for this lesson yet. A parent can add books from the library.</Missing>
              )}
            </div>
          </Part>

          <Part
            id="try"
            step={3}
            title="Try"
            lead={
              <>
                <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                  <NotebookPen aria-hidden="true" className="size-4 subject-ink" strokeWidth={2} />
                  On paper:
                </span>{" "}
                {page.task}
              </>
            }
          >
            <div className="space-y-6">
              {page.written.length > 0 && (
                <div>
                  <p className="label mb-2">Exam-style questions</p>
                  <WrittenPractice questions={page.written} />
                </div>
              )}
              {page.examQuestions.length > 0 && (
                <div>
                  <p className="label mb-2">Past paper questions</p>
                  <ExamQuestions questions={page.examQuestions} />
                </div>
              )}
              {page.practice.length > 0 ? (
                <div>
                  <p className="label mb-2">Exercises from your books</p>
                  <PassageReader passages={page.practice} label="Exercises for this lesson" />
                </div>
              ) : (
                page.examQuestions.length === 0 && page.written.length === 0 && <Missing>No book exercises or past paper questions are matched to this lesson yet. Use the task above.</Missing>
              )}
            </div>
          </Part>

          <Part id="check" step={4} title="Check" lead="No notes. This is what counts toward mastery.">
            {page.checkpoints.length > 0 ? (
              <LessonCheckpoints checkpoints={page.checkpoints} kind="recall" />
            ) : (
              <Missing>No checkpoint questions are written for this lesson yet. A parent adds them from Questions.</Missing>
            )}
          </Part>

          <Part id="next" step={5} title="Up next">
            <div className="grid gap-3 sm:grid-cols-2">
              {page.previous ? (
                <Link
                  href={`/learn/${encodeURIComponent(page.previous.objectiveCode)}`}
                  className="surface pressable group flex flex-col gap-1 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line"
                >
                  <span className="inline-flex items-center gap-1 text-caption font-medium text-muted">
                    <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
                    Lesson {page.previous.number}
                  </span>
                  <span className="line-clamp-2 text-[0.875rem] text-secondary group-hover:text-primary">{page.previous.text}</span>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {page.next ? (
                <Link
                  href={`/learn/${encodeURIComponent(page.next.objectiveCode)}`}
                  className="pressable group flex flex-col gap-1 rounded-card border border-accent-line bg-accent-soft p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line"
                >
                  <span className="inline-flex items-center gap-1 text-caption font-semibold text-accent-text">
                    Next: lesson {page.next.number}
                    <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} />
                  </span>
                  <span className="line-clamp-2 text-[0.875rem] font-medium text-primary">{page.next.text}</span>
                </Link>
              ) : (
                <p className="text-caption text-secondary">That is the last lesson in this course.</p>
              )}
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 text-caption text-muted">
              <PlayCircle aria-hidden="true" className="size-3.5" strokeWidth={2} />
              Today plans your periods; any lesson can be opened here.
            </p>
          </Part>
        </div>
      </div>
    </div>
  );
}
