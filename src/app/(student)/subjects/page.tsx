import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { EmptyState, PageHeading, Panel, Status } from "@/components/ui/primitives";
import { getCourses, type SubjectCourse } from "@/lib/data/course";
import { getSetupState } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export const metadata = { title: "Subjects" };

const PACE_TONE = { finished: "success", "on-track": "success", tight: "warning", behind: "danger", unknown: "neutral" } as const;
const PACE_LABEL = { finished: "Covered", "on-track": "On track", tight: "Tight", behind: "Behind", unknown: "No pace yet" } as const;

function CourseRow({ entry }: { entry: SubjectCourse }) {
  const { subject, course, pace } = entry;
  const percent = course.total ? Math.round((course.done / course.total) * 100) : 0;

  return (
    <li>
      <Link href={`/subjects/${subject.slug}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[0.9375rem] font-medium text-primary">{subject.subjectName}</span>
            <Status tone={PACE_TONE[pace.state]}>{PACE_LABEL[pace.state]}</Status>
            {subject.isElective && <span className="chip">Elective</span>}
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
            <span className="block h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
          </span>
          <span className="mt-1 block text-caption text-muted">
            {course.total === 0
              ? "Syllabus not imported yet"
              : `Lesson ${Math.min(course.done + 1, course.total)} of ${course.total}${course.next ? `: ${course.next.text}` : " · all covered"}`}
          </span>
        </span>
        <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2} />
      </Link>
    </li>
  );
}

export default async function SubjectsPage() {
  const state = await getSetupState();

  if (state.status !== "configured") {
    return (
      <>
        <PageHeading eyebrow="Courses" title="Subjects">
          Every subject is a course of lessons in syllabus order.
        </PageHeading>
        {state.status === "signed-out" ? <NeedsSignIn audience="learner" /> : <NeedsSignIn />}
      </>
    );
  }

  const courses = await getCourses(state.learnerId, state.activeTermId);

  return (
    <>
      <PageHeading eyebrow={`${state.term?.name ?? "No term"} · ${state.learnerName}`} title="Subjects">
        Each subject is a course you work through lesson by lesson, in the order the syllabus sets. Today puts the next
        lesson into each period for you.
      </PageHeading>

      {courses.length === 0 ? (
        <EmptyState title="No subjects on this term yet">
          Ask a parent to finish setting up. Once subjects are chosen, each one shows here as a course.
        </EmptyState>
      ) : (
        <Panel title="My courses">
          <ul className="divide-y divide-subtle">
            {courses.map((entry) => (
              <CourseRow key={entry.subject.enrollmentId} entry={entry} />
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
