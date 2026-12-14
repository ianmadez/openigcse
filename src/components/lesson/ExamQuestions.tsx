"use client";

import { ChevronDown, FileText } from "lucide-react";
import { useState } from "react";

import type { ExamQuestion } from "@/lib/data/exam-questions";
import { cn } from "@/lib/utils/cn";

/** Past-paper questions for the lesson, one open at a time, as printed (images keep the diagrams and answer lines). */
export function ExamQuestions({ questions }: { questions: ExamQuestion[] }) {
  const [open, setOpen] = useState(0);

  return (
    <ol className="space-y-2">
      {questions.map((q, index) => {
        const expanded = open === index;
        const label = [q.paperRef ? `Paper ${q.paperRef}` : q.sourceTitle, q.questionNumber ? `Q${q.questionNumber}` : null]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={q.id} className="overflow-hidden rounded-card border border-subtle bg-card shadow-card">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? -1 : index)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-line"
            >
              <FileText aria-hidden="true" className="size-4 shrink-0 text-muted" strokeWidth={2} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.875rem] font-medium text-primary">{label}</span>
                <span className="block text-caption text-muted">{q.sourceTitle}</span>
              </span>
              {q.marks && <span className="chip tabular">{q.marks} marks</span>}
              <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-muted transition-transform", expanded && "rotate-180")} strokeWidth={2} />
            </button>
            {expanded && (
              <div className="space-y-2 border-t border-subtle p-3">
                {q.images.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={src} alt={`${label}, part ${i + 1}`} loading="lazy" decoding="async" className="w-full rounded-panel border border-subtle bg-card" />
                ))}
                <p className="text-caption text-muted">
                  Answer on paper with full working and units. A parent can mark it from the marking desk if you photograph it as evidence.
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
