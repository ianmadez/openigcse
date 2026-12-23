"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { MathText } from "@/components/ui/MathText";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { addCheckpointMistakeAction, answerCheckpointAction } from "@/app/(student)/learning-actions";
import { AddToNotebook } from "@/components/student/AddToNotebook";
import { ActionButton } from "@/components/ui/Button";
import type { Checkpoint } from "@/lib/data/questions";
import { checkpointMessage } from "@/lib/learning/resolve";
import { cn } from "@/lib/utils/cn";

type Result = { ok: true; correct: boolean; correctOption: string | null; explanation: string } | { ok: false; error: string };

/**
 * The lesson's checkpoints, one at a time. Answers are marked by answer_checkpoint() in Postgres (the page never
 * holds the key); a refused write stays on screen. A wrong answer can go to the mistake notebook.
 */
export function LessonCheckpoints({ checkpoints, kind }: { checkpoints: Checkpoint[]; kind: "recall" | "practice" }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [checking, setChecking] = useState(false);
  const [score, setScore] = useState(0);

  const checkpoint = checkpoints[index];
  const finished = index >= checkpoints.length;

  const check = async () => {
    if (!checkpoint || !selected) return;
    setChecking(true);
    const outcome = await answerCheckpointAction({ questionId: checkpoint.id, option: selected, kind }).catch(
      () => ({ ok: false as const, error: "The server could not be reached." }),
    );
    setResult(outcome);
    if (outcome.ok && outcome.correct) setScore((value) => value + 1);
    setChecking(false);
  };

  const advance = () => {
    setIndex((value) => value + 1);
    setSelected(null);
    setResult(null);
  };

  if (finished) {
    return (
      <div role="status" className="rounded-card border border-subtle bg-card p-4">
        <p className="text-heading font-semibold text-primary tabular">
          {score} of {checkpoints.length} correct
        </p>
        <p className="mt-1 text-caption text-secondary">
          {score === checkpoints.length
            ? "All correct. This lesson moves toward secure, and it comes back for review before you forget it."
            : "Anything you missed is in your mistake notebook if you added it, and comes back on Review."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-subtle bg-card p-4 shadow-card">
      <p className="label tabular">
        Question {index + 1} of {checkpoints.length}
      </p>
      <p className="mt-1.5 text-[0.9375rem] font-medium leading-snug text-primary"><MathText>{checkpoint!.prompt}</MathText></p>

      <div role="radiogroup" aria-label="Answer options" className="mt-3 space-y-1.5">
        {checkpoint!.options.map((option) => {
          const chosen = selected === option.letter;
          return (
            <button
              key={option.letter}
              type="button"
              role="radio"
              aria-checked={chosen}
              disabled={checking || (result?.ok ?? false)}
              onClick={() => {
                setSelected(option.letter);
                setResult(null);
              }}
              className={cn(
                "pressable flex w-full items-start gap-2.5 rounded-panel border px-3 py-2.5 text-left text-[0.875rem] leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line",
                chosen ? "border-accent-line bg-accent-soft text-primary" : "border-subtle bg-card text-secondary hover:border-strong",
              )}
            >
              <span aria-hidden="true" className="font-semibold tabular">
                {option.letter}
              </span>
              <MathText>{option.text}</MathText>
            </button>
          );
        })}
      </div>

      {result === null || !result.ok ? (
        <>
          <ActionButton type="button" onClick={check} pending={checking} disabled={!selected} pendingLabel="Checking" className="mt-3 w-full">
            Check answer
          </ActionButton>
          {result && !result.ok && (
            <p role="alert" className="mt-2 text-caption text-danger-text">
              <ErrorLine prefix="Not checked: " message={result.error} />
            </p>
          )}
        </>
      ) : (
        <>
          <div
            role="status"
            className={cn(
              "mt-3 rounded-panel border px-3 py-2 text-caption",
              result.correct ? "border-success/40 bg-success-soft text-success-text" : "border-warning/40 bg-warning-soft text-warning-text",
            )}
          >
            <p className="font-semibold">{checkpointMessage(result)}</p>
            {result.explanation && <p className="mt-0.5"><MathText>{result.explanation}</MathText></p>}
          </div>
          {!result.correct && selected && (
            <AddToNotebook onAdd={(category) => addCheckpointMistakeAction({ questionId: checkpoint!.id, option: selected, category })} />
          )}
          <button type="button" onClick={advance} className="btn-secondary pressable mt-3 w-full">
            {index + 1 < checkpoints.length ? "Next question" : "See your score"}
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
          </button>
        </>
      )}
    </div>
  );
}
