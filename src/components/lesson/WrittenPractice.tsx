"use client";

import { Eye } from "lucide-react";
import { useState } from "react";

import { showAnswerAction } from "@/app/(student)/learning-actions";
import { ActionButton } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { MathText } from "@/components/ui/MathText";
import type { WrittenQuestion } from "@/lib/data/written-practice";

type Shown = { ok: true; answer: string; markScheme: string } | { ok: false; error: string };

/** Written questions to do on paper, one at a time, then mark against the answer. */
export function WrittenPractice({ questions }: { questions: WrittenQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<Shown | null>(null);
  const [loading, setLoading] = useState(false);
  const question = questions[index]!;

  const show = async () => {
    setLoading(true);
    setShown(await showAnswerAction(question.id).catch(() => ({ ok: false as const, error: "The server could not be reached." })));
    setLoading(false);
  };

  return (
    <div className="rounded-card border border-subtle bg-card p-4 shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <p className="label tabular">
          Question {index + 1} of {questions.length}
        </p>
        <span className="chip tabular">
          {question.marks} {question.marks === 1 ? "mark" : "marks"}
        </span>
      </div>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-primary">
        <MathText>{question.prompt}</MathText>
      </p>
      {question.images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt={`Picture ${i + 1} for this question`} className="mt-3 max-w-full rounded-panel border border-subtle bg-card" />
      ))}
      {question.parts.length > 0 && (
        <ol className="mt-3 space-y-2">
          {question.parts.map((part) => (
            <li key={part.label} className="flex gap-2 text-[0.9375rem] text-primary">
              <span className="font-medium">({part.label})</span>
              <span className="min-w-0 flex-1">
                <MathText>{part.prompt}</MathText>
              </span>
              <span className="shrink-0 text-caption text-muted tabular">[{part.marks}]</span>
            </li>
          ))}
        </ol>
      )}

      {shown?.ok ? (
        <div role="status" className="mt-4 space-y-3 rounded-panel border border-subtle bg-sunken p-3 text-[0.875rem] text-primary">
          {shown.answer && (
            <div>
              <p className="label">Model answer</p>
              <p className="mt-1"><MathText>{shown.answer}</MathText></p>
            </div>
          )}
          <div>
            <p className="label">Where the marks are</p>
            <p className="mt-1 text-secondary"><MathText>{shown.markScheme}</MathText></p>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => void show()}
            pending={loading}
            pendingLabel="Opening"
            icon={<Eye aria-hidden="true" className="size-4" strokeWidth={2} />}
          >
            Mark my answer
          </ActionButton>
          <span className="text-caption text-muted">Write yours on paper first.</span>
        </div>
      )}
      {shown && !shown.ok && (
        <p role="alert" className="mt-2 text-caption text-danger-text">
          <ErrorLine message={shown.error} />
        </p>
      )}

      {questions.length > 1 && (
        <button
          type="button"
          className="btn-ghost pressable mt-3"
          onClick={() => {
            setIndex((index + 1) % questions.length);
            setShown(null);
          }}
        >
          {index + 1 < questions.length ? "Next question" : "Back to the first"}
        </button>
      )}
    </div>
  );
}
