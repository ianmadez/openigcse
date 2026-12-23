"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { MathText } from "@/components/ui/MathText";
import { Check, ClipboardCopy, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";

import { setUpPaperAction, type SetUpPreview } from "@/app/(parent)/parent/(gated)/assessments/actions";
import { ActionButton } from "@/components/ui/Button";
import { DateField } from "@/components/ui/DateField";
import { MathMarkdown } from "@/components/ui/MathMarkdown";
import { Callout } from "@/components/ui/primitives";
import { ScrollList } from "@/components/ui/ScrollList";
import { WriteError } from "@/components/ui/WriteError";
import { paperPrompt } from "@/lib/assessment/aiPrompt";
import { paperTitle, RECIPES, type PaperKind, type PaperPlan } from "@/lib/planning/paper";
import { cn } from "@/lib/utils/cn";

type Plan = PaperPlan & { avoid: string[] };

export type SetupSubject = {
  code: string;
  name: string;
  plans: Record<PaperKind | "long", Plan>;
  already: Array<{ id: string; title: string; category: string }>;
};

const KINDS: Array<{ value: PaperKind; label: string }> = [
  { value: "Homework", label: "Homework" },
  { value: "WeeklyQuiz", label: "Weekly quiz" },
  { value: "MonthlyTest", label: "Monthly" },
];

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "pressable touch-target inline-flex items-center gap-1.5 rounded-panel border px-3 py-2 text-[0.875rem] font-medium",
        on ? "border-accent-line bg-accent-soft text-accent-text" : "border-subtle bg-card text-secondary hover:bg-sunken",
      )}
    >
      {on && <Check aria-hidden="true" className="size-3.5" strokeWidth={2.4} />}
      {children}
    </button>
  );
}

/**
 * Setting work in one pass. The parent picks the subject; what it covers, the title, the date, the
 * length and the questions already in the bank are filled in from where the learner is. Questions
 * the bank lacks come from one ready-made prompt, pasted back here and checked before anything saves.
 */
export function PaperSetup({
  subjects,
  dates,
  homeworkDates,
  today,
  stage,
  initialSubject,
  initialKind,
}: {
  subjects: SetupSubject[];
  dates: Record<PaperKind | "long", string>;
  homeworkDates: Array<{ date: string; label: string }>;
  today: string;
  stage: string | null;
  initialSubject: string | null;
  initialKind: PaperKind;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialSubject);
  const [kind, setKind] = useState<PaperKind>(initialKind);
  const [long, setLong] = useState(false);
  // Null means "as filled in": the value then follows the subject, kind and date.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [typedMinutes, setTypedMinutes] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [checked, setChecked] = useState<{ preview: SetUpPreview[]; marks: number; problems: string[] } | null>(null);
  const [copied, setCopied] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; title: string; message: string } | null>(null);
  const [checking, startChecking] = useTransition();
  const [saving, startSaving] = useTransition();
  // Only the latest check may write its answer: an earlier one can come back after the text changed.
  const latestCheck = useRef(0);

  const subject = subjects.find((entry) => entry.code === code) ?? null;
  const variant = kind === "Homework" && long ? "long" : kind;
  const plan = subject?.plans[variant] ?? null;
  const date = pickedDate ?? dates[variant];
  const title = typedTitle ?? (subject ? paperTitle(kind, subject.name, date) : "");
  const minutes = typedMinutes ?? String(plan?.minutes ?? 20);

  const forgetReply = () => {
    latestCheck.current += 1;
    setReply("");
    setChecked(null);
    setCheckError(null);
  };
  /** A different paper starts from its own filled-in values. */
  const reset = () => {
    setPickedDate(null);
    setTypedTitle(null);
    setTypedMinutes(null);
    setError(null);
    setDone(null);
    forgetReply();
  };

  const missing = plan ? plan.asks.reduce((sum, ask) => sum + ask.marks, 0) : 0;
  const total = (plan?.pickedMarks ?? 0) + (checked?.marks ?? 0);
  const clash = subject?.already.find((entry) => entry.category === kind) ?? null;

  const prompt =
    subject && plan && plan.asks.length
      ? paperPrompt({
          subjectCode: subject.code,
          subjectName: subject.name,
          paperLabel: RECIPES[kind].label,
          stage,
          focus: plan.focus,
          asks: plan.asks,
          avoid: plan.avoid,
        })
      : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this prompt:", prompt);
    }
  };

  const input = (text: string, checkOnly: boolean) => ({
    kind,
    subjectCode: code ?? "",
    title,
    date,
    minutes: Number(minutes),
    questionIds: plan?.picked.map((question) => question.id) ?? [],
    reply: text,
    checkOnly,
  });

  const check = (text: string) => {
    if (!text.trim()) return;
    const turn = ++latestCheck.current;
    setCheckError(null);
    startChecking(async () => {
      const result = await setUpPaperAction(input(text, true)).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
      if (turn !== latestCheck.current) return;
      if (result.ok) setChecked({ preview: result.preview, marks: result.marks, problems: result.problems });
      else {
        setChecked(null);
        setCheckError(result.error);
      }
    });
  };

  const save = () => {
    setError(null);
    startSaving(async () => {
      const result = await setUpPaperAction(input(checked ? reply : "", false)).catch(() => ({
        ok: false as const,
        error: "The server could not be reached. Look in the list below before trying again.",
      }));
      if (!result.ok) return setError(result.error);
      setDone({ id: result.id ?? "", title, message: result.message ?? "Set." });
      forgetReply();
      router.refresh();
    });
  };

  if (done) {
    return (
      <div className="space-y-3" role="status">
        <Callout tone="success" title={done.title}>
          {done.message}
        </Callout>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary pressable"
            onClick={() => {
              reset();
              setCode(null);
            }}
          >
            Set work for another subject
          </button>
          <Link href={`/parent/assessments/${done.id}`} className="btn-secondary pressable">
            Look at it
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="label mb-2">Subject</legend>
        <div className="flex flex-wrap gap-2">
          {subjects.map((entry) => (
            <Choice
              key={entry.code}
              on={entry.code === code}
              onClick={() => {
                if (entry.code === code) return;
                reset();
                setCode(entry.code);
              }}
            >
              {entry.name}
            </Choice>
          ))}
        </div>
      </fieldset>

      {!subject || !plan ? (
        <p className="text-caption text-muted">Pick a subject and the rest fills itself in.</p>
      ) : (
        <>
          <fieldset>
            <legend className="label mb-2">What to set</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((entry) => (
                <Choice
                  key={entry.value}
                  on={entry.value === kind}
                  onClick={() => {
                    if (entry.value === kind) return;
                    reset();
                    setKind(entry.value);
                  }}
                >
                  {entry.label}
                </Choice>
              ))}
            </div>
            {kind === "Homework" && (
              <label className="mt-2 flex items-center gap-2 text-[0.875rem] text-secondary">
                <input
                  type="checkbox"
                  checked={long}
                  onChange={(event) => {
                    reset();
                    setLong(event.target.checked);
                  }}
                  className="size-4"
                />
                A longer piece, wanted on Monday
              </label>
            )}
          </fieldset>

          {clash && (
            <p className="text-caption text-warning-text">
              Already set and not done yet:{" "}
              <Link href={`/parent/assessments/${clash.id}`} className="underline">
                {clash.title}
              </Link>
              . You can still set another.
            </p>
          )}

          <div>
            <p className="label mb-2">What it covers</p>
            {!plan.started && (
              <p className="mb-2 text-caption text-warning-text">No {subject.name} lesson has been done yet, so this is the first one in the syllabus.</p>
            )}
            <ScrollList rows={4} label="Lessons covered" className="space-y-1.5">
              {plan.focus.map((entry) => (
                <li key={entry.objectiveId} className="rounded-panel border border-subtle bg-sunken p-2.5">
                  <span className="block text-[0.875rem] text-primary">{entry.text}</span>
                  <span className="block text-caption text-muted">
                    {entry.code} - {entry.why}
                  </span>
                </li>
              ))}
            </ScrollList>
          </div>

          <div>
            <p className="label mb-2">{kind === "Homework" ? "Wanted by" : "Date"}</p>
            {kind === "Homework" && (
              <div className="mb-2 flex flex-wrap gap-2">
                {homeworkDates.map((entry) => (
                  <Choice key={entry.date} on={entry.date === date} onClick={() => setPickedDate(entry.date)}>
                    {entry.label}
                  </Choice>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
              <DateField
                value={date}
                min={today}
                onChange={(event) => setPickedDate(event.target.value || null)}
                aria-label={kind === "Homework" ? "Wanted by" : "Date"}
              />
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={300}
                value={minutes}
                onChange={(event) => setTypedMinutes(event.target.value)}
                className="field"
                aria-label="Minutes"
              />
            </div>
            <p className="mt-1 text-caption text-muted">
              {kind === "Homework" ? "The minutes are a guide. Homework has no timer and stays open until it is handed in." : "Minutes on the clock once the learner presses Start."}
            </p>
            <label className="mt-3 block">
              <span className="label">Title</span>
              <input value={title} onChange={(event) => setTypedTitle(event.target.value)} maxLength={120} className="field mt-1.5" />
            </label>
          </div>

          <div>
            <p className="label mb-2">
              Questions - {total} of {plan.targetMarks} marks ready
            </p>
            {plan.picked.length > 0 && (
              <details className="rounded-panel border border-subtle bg-sunken p-3">
                <summary className="cursor-pointer text-[0.875rem] font-medium text-primary">
                  {plan.picked.length} from your question bank, {plan.pickedMarks} {plan.pickedMarks === 1 ? "mark" : "marks"}
                </summary>
                <ScrollList as="ol" rows={6} label="Questions from the bank" className="mt-2 list-decimal space-y-1.5 pl-5 text-caption text-secondary">
                  {plan.picked.map((question) => (
                    <li key={question.id}>
                      <MathText>{question.prompt}</MathText> [{question.marks}]
                    </li>
                  ))}
                </ScrollList>
              </details>
            )}

            {missing > 0 && (
              <div className="mt-3 space-y-3">
                <p className="text-[0.875rem] text-secondary">
                  {plan.asks.length} more {plan.asks.length === 1 ? "question" : "questions"} ({missing} marks) are needed. Copy the prompt, send it to{" "}
                  <a href="https://claude.ai/new" target="_blank" rel="noreferrer noopener" className="text-accent-text underline">
                    Claude
                  </a>{" "}
                  or{" "}
                  <a href="https://chatgpt.com/" target="_blank" rel="noreferrer noopener" className="text-accent-text underline">
                    ChatGPT
                  </a>
                  , then paste the whole reply below.
                </p>
                <button type="button" onClick={copy} className={cn(checked ? "btn-secondary" : "btn-primary", "pressable")}>
                  {copied ? <Check aria-hidden="true" className="size-4" strokeWidth={2.4} /> : <ClipboardCopy aria-hidden="true" className="size-4" strokeWidth={2} />}
                  {copied ? "Copied" : "Copy the prompt"}
                </button>
                <textarea
                  value={reply}
                  onChange={(event) => {
                    latestCheck.current += 1;
                    setReply(event.target.value);
                    setChecked(null);
                    setCheckError(null);
                  }}
                  onPaste={(event) => {
                    // The value is only there after the paste has landed.
                    const box = event.currentTarget;
                    window.setTimeout(() => check(box.value), 0);
                  }}
                  rows={4}
                  className="field font-mono text-[0.75rem]"
                  placeholder="Paste the reply here"
                  aria-label="The assistant's reply"
                />
                {reply.trim() && !checked && (
                  <ActionButton type="button" variant="secondary" onClick={() => check(reply)} pending={checking} pendingLabel="Checking">
                    Check the reply
                  </ActionButton>
                )}
                {checkError && (
                  <p role="alert" className="text-caption text-danger-text">
                    <ErrorLine message={checkError} context={reply} />
                  </p>
                )}
              </div>
            )}

            {checked && (
              <div className="mt-3 rounded-panel border border-subtle bg-sunken p-3">
                <p className="text-[0.875rem] font-medium text-primary">
                  {checked.preview.length} new {checked.preview.length === 1 ? "question" : "questions"}, {checked.marks} marks. Skim the answers before you set it.
                </p>
                {checked.problems.length > 0 && (
                  <ScrollList rows={4} label="Rows left out" className="mt-1.5 space-y-0.5 text-caption text-warning-text">
                    {checked.problems.map((problem) => (
                      <li key={problem}><ErrorLine prefix="Left out. " message={problem} context={reply} /></li>
                    ))}
                  </ScrollList>
                )}
                <ScrollList as="ol" rows={4} label="New questions and answers" className="mt-2 space-y-2">
                  {checked.preview.map((question, index) => (
                    <li key={index} className="rounded-panel border border-subtle bg-card p-2.5 text-caption">
                      <div className="whitespace-pre-line text-primary">
                        <MathMarkdown>{question.prompt}</MathMarkdown>
                      </div>
                      <div className="mt-1 whitespace-pre-line text-success-text">
                        <MathMarkdown>{`Answer: ${question.answer}`}</MathMarkdown>
                      </div>
                      <p className="mt-1 text-muted">
                        {question.objectiveCode} - {question.marks} {question.marks === 1 ? "mark" : "marks"} - {question.difficulty === "ExamLevel" ? "Exam level" : question.difficulty}
                      </p>
                    </li>
                  ))}
                </ScrollList>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-subtle pt-4">
            <ActionButton
              type="button"
              onClick={save}
              pending={saving}
              pendingLabel="Setting"
              disabled={total === 0 || checking || (Boolean(reply.trim()) && !checked)}
              icon={<Send aria-hidden="true" className="size-4" strokeWidth={2} />}
            >
              {total > 0 && total < plan.targetMarks ? `Set it with ${total} marks` : "Set it"}
            </ActionButton>
            <WriteError error={error} onRetry={save} pending={saving} />
          </div>
        </>
      )}
    </div>
  );
}
