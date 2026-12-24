import Link from "next/link";
import { ArrowRight, Check, ClipboardCheck, LifeBuoy, ShieldCheck, TriangleAlert } from "lucide-react";
import { AutoWeekButton } from "@/components/parent/AutoWeekButton";
import { getCourses } from "@/lib/data/course";
import { dayOfWeekFor, getDayPlanItems, getOverrideForDate, getTimetableSlots } from "@/lib/data/timetable";
import { HomeworkCheck } from "@/components/parent/HomeworkCheck";
import { homeworkBoard } from "@/lib/assessment/due";
import { listAssessments } from "@/lib/data/assessment-builder";
import { todayIso } from "@/lib/data/dates";
import { NO_SCHOOL } from "@/lib/data/plan";
import { countRows } from "@/lib/data/household";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { EvidenceQueue } from "@/components/parent/EvidenceQueue";
import { CorrectionQueue } from "@/components/parent/CorrectionQueue";
import { EmptyState, PageHeading, Panel, Status } from "@/components/ui/primitives";
import { getTermAssessments } from "@/lib/data/assessments";
import { getAvailableSubjects, getEnrolledCurriculum } from "@/lib/data/curriculum";
import { getDevices, onlineCount } from "@/lib/data/devices";
import { listEvidenceQueue } from "@/lib/data/evidence";
import { getFocusPolicy } from "@/lib/data/focus";
import { countOpen, getMistakes } from "@/lib/data/mistakes";
import { RequestQueue } from "@/components/live/RequestQueue";
import { getRequests } from "@/lib/data/requests";
import { getSetupState } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export const metadata = { title: "Parent overview" };

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export default async function ParentOverviewPage() {
  const state = await getSetupState();

  if (state.status !== "configured") {
    return (
      <>
        <PageHeading title="Parent overview">
          Marking, term dates and focus controls, read from the household's own rows.
        </PageHeading>
        <NeedsSignIn />
      </>
    );
  }

  const today = todayIso(new Date(), state.timezone);
  const [courses, slots, override, questionCount, triviaCount] = await Promise.all([
    getCourses(state.learnerId, state.activeTermId),
    state.activeTermId ? getTimetableSlots(state.activeTermId) : Promise.resolve([]),
    getOverrideForDate(state.householdId, today),
    countRows("question_templates", state.householdId),
    countRows("trivia_modules", state.householdId),
  ]);

  const [subjects, mistakes, assessments, devices, requests, focus, available, evidence, setWork, todaysItems] = await Promise.all([
    state.activeTermId ? getEnrolledCurriculum(state.learnerId, state.activeTermId) : Promise.resolve([]),
    getMistakes(state.learnerId),
    state.activeTermId ? getTermAssessments(state.activeTermId) : Promise.resolve([]),
    getDevices(state.householdId),
    getRequests(state.householdId, 10),
    getFocusPolicy(state.householdId),
    getAvailableSubjects(),
    listEvidenceQueue(state.householdId),
    state.activeTermId ? listAssessments([state.activeTermId]) : Promise.resolve([]),
    getDayPlanItems(state.learnerId, today),
  ]);

  const openMistakes = countOpen(mistakes);
  const corrections = mistakes.filter((mistake) => mistake.state === "waiting");
  const pending = requests.filter((request) => request.status === "pending").length;
  const nextAssessment = assessments.find((assessment) => assessment.upcoming && assessment.kind !== "homework") ?? null;
  const unpaired = available.filter((subject) => !subject.hasPrivateRoute);

  // Homework follows the day: the subjects on today's timetable, then anything still out.
  const schoolToday = !(override && NO_SCHOOL.has(override.type));
  const todaysSubjects = slots
    .filter((slot) => schoolToday && slot.slotType === "subject" && slot.dayOfWeek === dayOfWeekFor(today))
    .flatMap((slot) => (slot.subjectCode ? [{ code: slot.subjectCode, name: slot.subjectName ?? slot.subjectCode }] : []));
  const homework = homeworkBoard(todaysSubjects, setWork, today);
  const todaysLessons = todaysItems.filter((item) => item.itemType === "lesson" || item.objectiveCode);
  const lessonCount = { done: todaysLessons.filter((item) => item.status === "done").length, total: todaysLessons.length };

  // What still needs a parent, in the order a family meets it. Done items drop to a tick.
  const steps = [
    {
      done: Boolean(state.activeTermId),
      title: "Term dates",
      detail: state.term ? `${state.term.name} is running.` : "Set the school year so the app knows which days are school days.",
      href: "/parent/term-planner",
      action: "Open the term planner",
    },
    {
      done: courses.length > 0,
      title: "Subjects",
      detail: courses.length ? `${courses.length} subjects, each a course of lessons in syllabus order.` : "Choose the subjects being studied.",
      href: "/parent/term-planner",
      action: "Choose subjects",
    },
    {
      done: slots.length > 0,
      title: "The school week",
      detail: slots.length
        ? `${slots.filter((slot) => slot.slotType !== "break").length} lessons a week are timetabled. Each one gets the next lesson automatically.`
        : "No timetable yet. The app can lay one out from the subjects in one press.",
      href: "/parent/timetable",
      action: "See the timetable",
      auto: slots.length === 0 && courses.length > 0,
    },
    {
      done: devices.length > 0,
      title: "The study device",
      detail: devices.length ? "Paired." : "Pair the device your child studies on, so they sign in without your password.",
      href: "/parent/settings",
      action: "Pair a device",
    },
    {
      done: questionCount > 0,
      title: "Quick checks (optional)",
      detail: questionCount
        ? `${questionCount} questions in the bank.`
        : "Lessons work without them. To add some, let Claude or ChatGPT write them and import the file.",
      href: "/parent/questions",
      action: "Add questions",
    },
    {
      done: triviaCount > 0,
      title: "Trivia (optional)",
      detail: triviaCount ? `${triviaCount} documentaries.` : "Paste a YouTube link and the details fill themselves in.",
      href: "/parent/trivia",
      action: "Add a documentary",
    },
  ];
  const remaining = steps.filter((step) => !step.done);

  return (
    <>
      {remaining.length > 0 && (
        <div className="mb-4">
          <Panel
            title="Getting set up"
            description="The app plans every lesson itself. These are the few things only you can decide."
            action={<Status tone="info">{steps.length - remaining.length} of {steps.length} done</Status>}
          >
            <ul className="space-y-2">
              {steps.map((step) => (
                <li key={step.title} className="flex flex-wrap items-start gap-2.5 rounded-panel border border-subtle bg-sunken p-3">
                  <span
                    aria-hidden="true"
                    className={
                      step.done
                        ? "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-text"
                        : "mt-0.5 size-5 shrink-0 rounded-full border-2 border-subtle"
                    }
                  >
                    {step.done && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.875rem] font-medium text-primary">{step.title}</span>
                    <span className="block text-caption text-muted">{step.detail}</span>
                  </span>
                  {!step.done &&
                    ("auto" in step && step.auto ? (
                      <AutoWeekButton />
                    ) : (
                      <Link href={step.href} className="btn-secondary pressable shrink-0">
                        {step.action}
                        <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
                      </Link>
                    ))}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {courses.length > 0 && (
        <div className="mb-4">
          <HomeworkCheck rows={homework} lessons={lessonCount} />
        </div>
      )}

      {courses.length > 0 && (
        <div className="mb-4">
          <Panel title="Where each course is" description="Lessons follow the syllabus order. Pace compares the timetable with the exam date.">
            <ul className="divide-y divide-subtle">
              {courses.map(({ subject, course, pace }) => (
                <li key={subject.enrollmentId} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.875rem] font-medium text-primary">
                      {subject.subjectName}{" "}
                      <span className="font-normal text-muted tabular">
                        · lesson {Math.min(course.done + 1, Math.max(course.total, 1))} of {course.total}
                      </span>
                    </span>
                    <span className="block text-caption text-muted">{pace.message}</span>
                  </span>
                  <Status tone={pace.state === "behind" ? "danger" : pace.state === "tight" ? "warning" : pace.state === "unknown" ? "neutral" : "success"}>
                    {pace.state === "on-track" ? "On track" : pace.state === "finished" ? "Covered" : pace.state === "unknown" ? "No pace yet" : pace.state === "tight" ? "Tight" : "Behind"}
                  </Status>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      <PageHeading eyebrow={`${state.householdName} - ${state.term?.name ?? "no active term"}`} title="Parent overview">
        Everything here is a live read. An empty panel means nothing has happened yet, not that the data is missing.
      </PageHeading>

      <div className="mb-4">
        <Panel
          title="Requests"
          description="Asks from the learner. One tap answers, and the answer reaches the study screen within seconds."
        >
          <RequestQueue householdId={state.householdId} requests={requests} />
        </Panel>
      </div>

      <div className="mb-4">
        <Panel
          title="Work to review"
          description="Photos, PDFs and write-ups the learner sent. Approve them or send them back with notes."
          action={<Status tone={evidence.length > 0 ? "warning" : "success"}>{evidence.length} waiting</Status>}
        >
          <EvidenceQueue items={evidence} />
        </Panel>
      </div>

      <div className="mb-4">
        <Panel
          title="Corrections to accept"
          description="Answers rewritten after losing marks. Accept one and new questions on the same idea follow, or send it back with a note."
          action={<Status tone={corrections.length > 0 ? "warning" : "success"}>{corrections.length} waiting</Status>}
        >
          <CorrectionQueue items={corrections} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Waiting on you"
          action={<Status tone={pending > 0 ? "warning" : "success"}>{pending} request(s)</Status>}
        >
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5 rounded-panel border border-subtle bg-sunken p-3">
              <LifeBuoy aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-info-text" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <p className="text-[0.875rem] font-medium text-primary">
                  {pending === 0 ? "No open requests" : `${pending} request${pending === 1 ? "" : "s"} from the learner`}
                </p>
                <p className="text-caption text-muted">
                  {pending === 0 ? "Answered asks are listed under Requests above." : "Answer them in Requests above or on the Live screen."}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2.5 rounded-panel border border-subtle bg-sunken p-3">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning-text" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <p className="text-[0.875rem] font-medium text-primary">
                  {openMistakes === 0 ? "No open mistakes" : `${openMistakes} mistake(s) still unresolved`}
                </p>
                <p className="text-caption text-muted">
                  {openMistakes === 0
                    ? "Nothing has been marked down yet."
                    : "They resurface in the learner's review queue."}
                </p>
              </div>
            </li>

            <li className="flex items-start gap-2.5 rounded-panel border border-subtle bg-sunken p-3">
              <ClipboardCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" strokeWidth={2} />
              <div className="min-w-0 flex-1">
                <p className="text-[0.875rem] font-medium text-primary">
                  {devices.length === 0
                    ? "No device paired"
                    : `${onlineCount(devices)} of ${devices.length} device(s) seen recently`}
                </p>
                <p className="text-caption text-muted">
                  {devices.length === 0 ? "Pair the study device from settings." : "Paired devices report a heartbeat."}
                </p>
              </div>
              <Link href="/parent/settings" className="btn-secondary pressable shrink-0">
                Open
                <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
              </Link>
            </li>
          </ul>
        </Panel>

        <Panel title="Next assessment" description="Pulled from the term planner.">
          {nextAssessment ? (
            <div>
              <p className="text-heading font-semibold text-primary">{nextAssessment.title}</p>
              <p className="mt-1 text-caption text-muted">
                {dateFormat.format(new Date(nextAssessment.scheduledFor))} - {nextAssessment.daysUntil === 0 ? "today" : nextAssessment.daysUntil === 1 ? "tomorrow" : `${nextAssessment.daysUntil} days away`}
                {nextAssessment.durationMinutes ? ` - ${nextAssessment.durationMinutes} min` : ""}
              </p>
              <Link href="/parent/term-planner" className="btn-secondary pressable mt-3">
                Adjust the term
                <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
              </Link>
            </div>
          ) : (
            <EmptyState title="Nothing scheduled">
              The term planner writes assessments here once a parent adds one.
            </EmptyState>
          )}

          <div className="mt-5 border-t border-subtle pt-4">
            <p className="label mb-2">Focus</p>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[0.875rem] text-secondary">
                <ShieldCheck
                  aria-hidden="true"
                  className={focus?.isLocked ? "size-4 text-success" : "size-4 text-muted"}
                  strokeWidth={2}
                />
                {focus ? (focus.isLocked ? "Locked to the study routes" : "Open") : "No policy yet"}
              </span>
              <Link href="/parent/focus" className="text-caption font-medium text-accent-text">
                Change
              </Link>
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Syllabus packages" description="What this term is entered for, and what still has no route.">
          {subjects.length === 0 ? (
            <EmptyState title="No enrolments yet">
              Finish onboarding or add subjects in the term planner, and the enrolled papers appear here.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-subtle">
              {subjects.map((subject) => (
                <li key={subject.enrollmentId} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block text-[0.875rem] text-primary">
                      {subject.subjectCode} {subject.subjectName}
                    </span>
                    <span className="block text-caption text-muted">
                      {subject.versionLabel} - {subject.counts.objectives} objectives - {subject.tier} tier
                    </span>
                  </span>
                  <Status
                    tone={
                      subject.versionStatus === "active"
                        ? "success"
                        : subject.counts.objectives === 0
                          ? "danger"
                          : "warning"
                    }
                  >
                    {subject.versionStatus === "active"
                      ? "Extracted"
                      : subject.counts.objectives === 0
                        ? "No content"
                        : "Draft"}
                  </Status>
                </li>
              ))}
            </ul>
          )}

          {unpaired.length > 0 && (
            <p className="mt-3 text-caption text-muted">
              {unpaired.length} subject{unpaired.length === 1 ? "" : "s"} in the catalogue still have no private
              candidate route ({unpaired.map((subject) => subject.code).join(", ")}), so they cannot be enrolled yet.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
