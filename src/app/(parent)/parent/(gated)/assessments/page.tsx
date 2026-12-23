import Link from "next/link";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { AssessmentBuilder } from "@/components/parent/AssessmentBuilder";
import { PaperSetup } from "@/components/parent/PaperSetup";
import { EmptyState, PageHeading, Panel, Status } from "@/components/ui/primitives";
import { KIND_NAME, STATE_LABEL, type SittingState } from "@/lib/assessment/builder";
import { listAssessments } from "@/lib/data/assessment-builder";
import { todayIso } from "@/lib/data/dates";
import { getSetupState } from "@/lib/data/session";
import { getTerms } from "@/lib/data/terms";
import { ScrollList } from "@/components/ui/ScrollList";

import type { PaperKind } from "@/lib/planning/paper";

import { builderContext } from "./context";
import { setupContext } from "./setup";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assessments" };

const TONE: Record<SittingState, "neutral" | "info" | "warning" | "success"> = {
  draft: "neutral",
  scheduled: "info",
  in_progress: "warning",
  handed_in: "warning",
  marked: "success",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const SETUP_KINDS: PaperKind[] = ["Homework", "WeeklyQuiz", "MonthlyTest"];

export default async function AssessmentsPage({ searchParams }: { searchParams: Promise<{ subject?: string; kind?: string }> }) {
  const state = await getSetupState();
  const heading = (
    <PageHeading eyebrow="Assessments" title="Homework, quizzes and tests">
      Pick a subject and the work fills itself in from the lessons already taught. Mark it at the marking desk when it comes back.
    </PageHeading>
  );

  if (state.status !== "configured") {
    return (
      <>
        {heading}
        <NeedsSignIn />
      </>
    );
  }

  const [terms, search] = await Promise.all([getTerms(state.householdId), searchParams]);
  const today = todayIso(new Date(), state.timezone);
  const [assessments, context] = await Promise.all([
    listAssessments(terms.map((term) => term.id)),
    state.activeTermId ? builderContext(state.householdId, state.learnerId, state.activeTermId) : Promise.resolve(null),
  ]);
  const setup = state.term
    ? await setupContext({ householdId: state.householdId, learnerId: state.learnerId, term: state.term, today, assessments })
    : null;
  const initialKind = SETUP_KINDS.find((kind) => kind === search.kind) ?? "Homework";
  const initialSubject = setup?.subjects.find((subject) => subject.code === search.subject)?.code ?? null;

  return (
    <>
      {heading}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel title="Set some work">
            {!setup || setup.subjects.length === 0 ? (
              <p className="text-caption text-secondary">
                Enrol the learner in a subject for the running term first, in the term planner.
              </p>
            ) : (
              <PaperSetup
                key={`${initialSubject}-${initialKind}`}
                subjects={setup.subjects}
                dates={setup.dates}
                homeworkDates={setup.homeworkDates}
                today={today}
                stage={state.learnerStage}
                initialSubject={initialSubject}
                initialKind={initialKind}
              />
            )}
          </Panel>

          {context && context.subjects.length > 0 && (
            <details className="surface p-4 sm:p-5">
              <summary className="cursor-pointer text-[0.9375rem] font-semibold text-primary">Build one by hand</summary>
              <p className="mb-3 mt-1 text-caption text-muted">
                For topic tests, exams and past papers: create it, choose the questions yourself, then schedule it.
              </p>
              <AssessmentBuilder existing={null} subjects={context.subjects} bank={[]} tree={[]} zone={context.zone} today={today} />
            </details>
          )}
        </div>

        <section aria-labelledby="all-assessments">
          <h2 id="all-assessments" className="mb-2 text-heading font-semibold text-primary">
            All assessments
          </h2>
          {assessments.length === 0 ? (
            <EmptyState title="None yet">The first one you create appears here.</EmptyState>
          ) : (
            <ScrollList rows={8} label="All assessments" className="surface divide-y divide-subtle">
              {assessments.map((assessment) => (
                <li key={assessment.id}>
                  <Link
                    href={assessment.state === "handed_in" || assessment.state === "marked" ? `/parent/marking-desk?assessment=${assessment.id}` : `/parent/assessments/${assessment.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-sunken focus-visible:bg-sunken"
                  >
                    <span className="min-w-0">
                      <span className="block text-[0.875rem] font-medium text-primary">{assessment.title}</span>
                      <span className="block text-caption text-muted tabular">
                        {assessment.subjectCode ?? "No subject"} - {KIND_NAME[assessment.category] ?? assessment.category} -{" "}
                        {assessment.scheduledDate ? dateFormat.format(new Date(`${assessment.scheduledDate}T00:00:00Z`)) : "No date"} -{" "}
                        {assessment.totalMarks} marks
                        {assessment.studentScore !== null ? ` - scored ${assessment.studentScore}%` : ""}
                      </span>
                    </span>
                    <Status tone={TONE[assessment.state]}>{STATE_LABEL[assessment.state]}</Status>
                  </Link>
                </li>
              ))}
            </ScrollList>
          )}
        </section>
      </div>
    </>
  );
}
