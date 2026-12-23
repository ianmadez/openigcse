"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Check, ClipboardCopy, Download, FileUp, Sparkles, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { importQuestionsCsvAction, type ImportResult } from "@/app/(parent)/parent/(gated)/questions/import-actions";
import { ActionButton } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { questionPrompt, type PromptObjective } from "@/lib/assessment/aiPrompt";
import { questionTemplateCsv } from "@/lib/assessment/csv";
import { ScrollList } from "@/components/ui/ScrollList";

/** Most objectives one prompt should carry; past this an assistant starts skipping rows. */
const PROMPT_LIMIT = 40;

/**
 * Questions in bulk, in three steps: copy a prompt that names the syllabus objectives in view,
 * let Claude or ChatGPT write the CSV, then paste it back. Everything the page is filtered to
 * (subject, topic, objective) decides which objectives the prompt and the template carry.
 */
export function QuestionImport({
  objectives,
  scope,
  subjectName,
  stage,
}: {
  objectives: PromptObjective[];
  scope: string;
  subjectName: string | null;
  stage: string | null;
}) {
  const router = useRouter();
  const [perObjective, setPerObjective] = useState("2");
  const [style, setStyle] = useState<"mixed" | "mcq" | "written">("mixed");
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [quiz, setQuiz] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, startTransition] = useTransition();

  const inPrompt = objectives.slice(0, PROMPT_LIMIT);
  const prompt = questionPrompt({
    subjectName,
    scope,
    objectives: inPrompt,
    perObjective: Number(perObjective),
    style,
    stage,
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      window.prompt("Copy this prompt:", prompt);
    }
  };

  const download = () => {
    const blob = new Blob([questionTemplateCsv(objectives.map((objective) => ({ ...objective, id: "", title: objective.text })))], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `questions-${scope.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const run = (dryRun: boolean) =>
    startTransition(async () => {
      const outcome = await importQuestionsCsvAction({ text, dryRun, quizTitle: quiz ? quizTitle || "Imported quiz" : "" }).catch(
        () => ({ ok: false as const, error: "The server could not be reached." }),
      );
      setResult(outcome);
      if (outcome.ok && !outcome.dryRun) {
        setText("");
        router.refresh();
      }
    });

  const checked = result?.ok && result.dryRun && result.count > 0;

  return (
    <details className="surface group mb-4 p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2.5">
        <Sparkles aria-hidden="true" className="size-4 text-accent-text" strokeWidth={2} />
        <span className="flex-1">
          <span className="block text-[0.9375rem] font-semibold text-primary">Add questions in bulk</span>
          <span className="block text-caption text-secondary">
            Let Claude or ChatGPT write them from the syllabus, then import the file. Covers: {scope}.
          </span>
        </span>
        <span className="btn-secondary pressable group-open:hidden">Open</span>
      </summary>

      <ol className="mt-4 space-y-4">
        <li>
          <p className="text-[0.875rem] font-semibold text-primary">1. Copy the prompt</p>
          <p className="mt-0.5 text-caption text-secondary">
            It lists the {inPrompt.length} {inPrompt.length === 1 ? "objective" : "objectives"} you have filtered to, with their
            exact codes.
            {objectives.length > PROMPT_LIMIT &&
              ` That is the first ${PROMPT_LIMIT} of ${objectives.length}; filter to one topic above for the rest, a topic at a time.`}
            {objectives.length === 0 && " Filter to a subject or topic above first."}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[10rem_12rem_auto] sm:items-end">
            <label className="block">
              <span className="label">Per objective</span>
              <Select value={perObjective} onChange={(event) => setPerObjective(event.target.value)} className="mt-1">
                {[1, 2, 3, 4, 5].map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? "question" : "questions"}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="label">Kind</span>
              <Select value={style} onChange={(event) => setStyle(event.target.value as typeof style)} className="mt-1">
                <option value="mixed">A mix</option>
                <option value="mcq">Multiple choice only</option>
                <option value="written">Written answers only</option>
              </Select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copy} disabled={objectives.length === 0} className="btn-primary pressable">
                {copied ? <Check aria-hidden="true" className="size-4" strokeWidth={2.4} /> : <ClipboardCopy aria-hidden="true" className="size-4" strokeWidth={2} />}
                {copied ? "Copied" : "Copy prompt"}
              </button>
              <button type="button" onClick={download} disabled={objectives.length === 0} className="btn-ghost pressable">
                <Download aria-hidden="true" className="size-4" strokeWidth={2} />
                Blank template
              </button>
            </div>
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-caption font-medium text-accent-text">See the prompt</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-panel border border-subtle bg-sunken p-3 text-[0.75rem] text-secondary">
              {prompt}
            </pre>
          </details>
        </li>

        <li>
          <p className="text-[0.875rem] font-semibold text-primary">2. Paste it into Claude or ChatGPT</p>
          <p className="mt-0.5 text-caption text-secondary">
            Open{" "}
            <a href="https://claude.ai/new" target="_blank" rel="noreferrer noopener" className="text-accent-text underline">
              Claude
            </a>{" "}
            or{" "}
            <a href="https://chatgpt.com/" target="_blank" rel="noreferrer noopener" className="text-accent-text underline">
              ChatGPT
            </a>
            , paste, and send. Skim what comes back: you know your child, and a wrong answer key is worse than none.
          </p>
        </li>

        <li>
          <p className="text-[0.875rem] font-semibold text-primary">3. Paste the reply here</p>
          <p className="mt-0.5 text-caption text-secondary">Paste the whole reply, code block and all, or choose the .csv file.</p>
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setResult(null);
            }}
            rows={6}
            className="field mt-2 font-mono text-[0.75rem]"
            placeholder="subject,objective,objective_text,kind,prompt,..."
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="btn-ghost pressable cursor-pointer">
              <FileUp aria-hidden="true" className="size-4" strokeWidth={2} />
              Choose a .csv file
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="sr-only"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    setText(await file.text());
                    setResult(null);
                  }
                  event.target.value = "";
                }}
              />
            </label>
            <ActionButton type="button" variant="secondary" onClick={() => run(true)} pending={pending && !checked} disabled={!text.trim() || pending} pendingLabel="Checking">
              Check the file
            </ActionButton>
          </div>

          {result && !result.ok && <p className="mt-2 text-caption text-danger-text"><ErrorLine message={result.error} context={text} /></p>}
          {result?.ok && (
            <div className="mt-2 rounded-panel border border-subtle bg-sunken p-3">
              <p className="text-[0.875rem] text-primary">{result.message}</p>
              {result.skipped > 0 && <p className="text-caption text-muted">{result.skipped} rows without a question were skipped.</p>}
              {result.errors.length > 0 && (
                <ScrollList rows={8} label="Import errors" className="mt-1.5 space-y-0.5 text-caption text-warning-text">
                  {result.errors.slice(0, 30).map((error, index) => (
                    <li key={index}>
                      <ErrorLine message={`Line ${error.line}: ${error.message}`} context={text} />
                    </li>
                  ))}
                  {result.errors.length > 30 && <li>and {result.errors.length - 30} more.</li>}
                </ScrollList>
              )}
              {!result.dryRun && result.quizId && (
                <Link href={`/parent/assessments/${result.quizId}`} className="btn-secondary pressable mt-2">
                  Review the draft quiz
                </Link>
              )}
            </div>
          )}

          {checked && (
            <div className="mt-3 space-y-2">
              <label className="flex items-center gap-2 text-[0.875rem] text-secondary">
                <input type="checkbox" checked={quiz} onChange={(event) => setQuiz(event.target.checked)} className="size-4" />
                Also turn them into a draft quiz
              </label>
              {quiz && (
                <input
                  value={quizTitle}
                  onChange={(event) => setQuizTitle(event.target.value)}
                  maxLength={120}
                  className="field max-w-sm"
                  placeholder="Quiz title, like Week 3 quiz"
                  aria-label="Quiz title"
                />
              )}
              <ActionButton
                type="button"
                onClick={() => run(false)}
                pending={pending}
                pendingLabel="Importing"
                icon={<Upload aria-hidden="true" className="size-4" strokeWidth={2.2} />}
              >
                Import {result.ok ? result.count : 0} questions
              </ActionButton>
            </div>
          )}
        </li>
      </ol>
    </details>
  );
}
