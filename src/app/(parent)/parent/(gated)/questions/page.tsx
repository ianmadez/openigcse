import { MathText } from "@/components/ui/MathText";
import { Select } from "@/components/ui/Select";
import { Filter, Plus } from "lucide-react";
import Form from "next/form";
import Link from "next/link";

import { SubmitButton } from "@/components/ui/Button";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { EmptyState, PageHeading, Status } from "@/components/ui/primitives";
import { DIFFICULTIES, DIFFICULTY_LABEL, KIND_LABEL, QUESTION_KINDS, TIERS } from "@/lib/assessment/question";
import { listQuestionPage, QUESTIONS_PER_PAGE, type QuestionFilters } from "@/lib/data/question-bank";
import { mathPreview } from "@/lib/utils/math";
import { getSetupState } from "@/lib/data/session";
import { getStandings } from "@/lib/data/standing";
import { lessonsAroundNow } from "@/lib/planning/paper";

import { questionContext } from "./context";
import { QuestionImport } from "@/components/parent/QuestionImport";
import { ScrollList } from "@/components/ui/ScrollList";

export const dynamic = "force-dynamic";
export const metadata = { title: "Question bank" };

type Search = Record<keyof QuestionFilters | "page", string | undefined>;

export default async function QuestionBankPage({ searchParams }: { searchParams: Promise<Partial<Search>> }) {
  const state = await getSetupState();
  const heading = (
    <PageHeading eyebrow="Question bank" title="Questions for quizzes and tests">
      Every question is tagged to one syllabus objective, so a mark lost on it shows up against that objective.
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

  const search = await searchParams;
  const filters: QuestionFilters = Object.fromEntries(
    Object.entries(search).filter(([key, value]) => key !== "page" && typeof value === "string" && value !== ""),
  );
  const page = Math.max(1, Math.floor(Number(search.page)) || 1);
  const pageLink = (target: number) => `/parent/questions?${new URLSearchParams({ ...(filters as Record<string, string>), page: String(target) })}`;

  const [{ tree }, { questions, total }, standings] = await Promise.all([
    questionContext(state.learnerId, state.activeTermId),
    listQuestionPage(state.householdId, filters, page),
    state.activeTermId ? getStandings(state.learnerId, state.activeTermId) : Promise.resolve([]),
  ]);

  const subject = tree.find((item) => item.subjectCode === filters.subject);
  const topics = subject?.topics ?? [];
  const objectives = topics.find((topic) => topic.code === filters.topic)?.objectives ?? [];
  const filtered = Object.keys(filters).length > 0;

  // The bulk import follows the filters: whatever subject, topic or objective is in view.
  const topic = topics.find((item) => item.code === filters.topic);
  const pickedObjective = objectives.find((item) => item.id === filters.objective);
  const scopeTopics = topic ? [topic] : subject ? subject.topics : [];
  const scopeSubjects = subject ? [subject] : tree;
  // No topic picked: the prompt covers the lessons around where the learner is, not the whole syllabus.
  const aroundNow = standings
    .filter((entry) => !subject || entry.subjectCode === subject.subjectCode)
    .flatMap((entry) =>
      lessonsAroundNow(entry.lessons, entry.taughtOn).map((lesson) => ({ subjectCode: entry.subjectCode, code: lesson.objectiveCode, text: lesson.text })),
    );
  const picked = Boolean(topic || pickedObjective);
  const importObjectives = !picked && aroundNow.length > 0 ? aroundNow : scopeSubjects.flatMap((item) =>
    (item === subject ? scopeTopics : item.topics).flatMap((entry) =>
      entry.objectives
        .filter((objective) => !pickedObjective || objective.id === pickedObjective.id)
        .map((objective) => ({ subjectCode: item.subjectCode, code: objective.code, text: objective.text })),
    ),
  );
  const scope = pickedObjective
    ? `${subject?.subjectName} objective ${pickedObjective.code}`
    : topic
      ? `${subject?.subjectName} topic ${topic.code} ${topic.name}`
      : subject
        ? `${subject.subjectName}, the lessons just taught and the next ones`
        : "every subject, the lessons just taught and the next ones";

  return (
    <>
      {heading}

      <QuestionImport
        objectives={importObjectives}
        scope={scope}
        subjectName={subject?.subjectName ?? null}
        stage={state.learnerStage}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-caption text-secondary tabular">
          {total} {total === 1 ? "question" : "questions"}
          {filtered ? " match" : " in the bank"}
        </p>
        <Link href="/parent/questions/new" className="btn-primary pressable">
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          New question
        </Link>
      </div>

      {/* next/form: filtering is a client navigation, so the shell stays and the list skeleton shows. */}
      <Form action="/parent/questions" className="surface mb-4 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
        <label className="block">
          <span className="label">Subject</span>
          <Select name="subject" defaultValue={filters.subject ?? ""} className="field mt-1.5">
            <option value="">All</option>
            {tree.map((item) => (
              <option key={item.subjectCode} value={item.subjectCode}>
                {item.subjectCode} {item.subjectName}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="label">Topic</span>
          <Select name="topic" defaultValue={filters.topic ?? ""} disabled={!subject} className="field mt-1.5">
            <option value="">{subject ? "All" : "Pick a subject"}</option>
            {topics.map((topic) => (
              <option key={topic.code} value={topic.code}>
                {topic.code} {topic.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="label">Objective</span>
          <Select name="objective" defaultValue={filters.objective ?? ""} disabled={objectives.length === 0} className="field mt-1.5">
            <option value="">{objectives.length ? "All" : "Pick a topic"}</option>
            {objectives.map((objective) => (
              <option key={objective.id} value={objective.id}>
                {objective.code}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="label">Kind</span>
          <Select name="kind" defaultValue={filters.kind ?? ""} className="field mt-1.5">
            <option value="">All</option>
            {QUESTION_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {KIND_LABEL[kind]}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="label">Tier</span>
          <Select name="tier" defaultValue={filters.tier ?? ""} className="field mt-1.5">
            <option value="">All</option>
            {TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {tier === "Both" ? "Core and Extended" : tier}
              </option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="label">Difficulty</span>
          <Select name="difficulty" defaultValue={filters.difficulty ?? ""} className="field mt-1.5">
            <option value="">All</option>
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {DIFFICULTY_LABEL[difficulty]}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-3 lg:col-span-6">
          <SubmitButton variant="secondary" pendingLabel="Filtering" icon={<Filter aria-hidden="true" className="size-4" strokeWidth={2} />}>
            Filter
          </SubmitButton>
          {filtered && (
            <Link href="/parent/questions" className="btn-ghost pressable">
              Clear
            </Link>
          )}
        </div>
      </Form>

      {questions.length === 0 ? (
        <EmptyState title={filtered ? "No questions match" : "The bank is empty"}>
          {filtered
            ? "Loosen a filter, or write a question for this objective."
            : "Write the first question. Multiple choice, short answer, structured and calculation questions are all supported."}
        </EmptyState>
      ) : (
        <ScrollList rows={10} label="Questions" className="surface divide-y divide-subtle">
          {questions.map((question) => (
            <li key={question.id}>
              <Link
                href={`/parent/questions/${question.id}`}
                className="flex flex-wrap items-start justify-between gap-2 p-4 hover:bg-sunken focus-visible:bg-sunken"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.875rem] text-primary"><MathText>{mathPreview(question.prompt)}</MathText></span>
                  <span className="mt-1 block text-caption text-muted">
                    {question.objective
                      ? `${question.objective.subjectCode} ${question.objective.code} - ${question.objective.topicName}`
                      : "Objective not found"}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Status tone="neutral">{KIND_LABEL[question.kind] ?? question.kind}</Status>
                  <span className="chip tabular">
                    {question.marks} {question.marks === 1 ? "mark" : "marks"}
                  </span>
                  {question.usedIn > 0 && <Status tone="info">On {question.usedIn}</Status>}
                </span>
              </Link>
            </li>
          ))}
        </ScrollList>
      )}

      {total > QUESTIONS_PER_PAGE && (
        <nav aria-label="More questions" className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {page > 1 ? <Link href={pageLink(page - 1)} className="btn-secondary pressable">Newer</Link> : <span />}
          <span className="text-caption text-muted tabular">
            Page {page} of {Math.ceil(total / QUESTIONS_PER_PAGE)}
          </span>
          {page * QUESTIONS_PER_PAGE < total ? <Link href={pageLink(page + 1)} className="btn-secondary pressable">Older</Link> : <span />}
        </nav>
      )}
    </>
  );
}
