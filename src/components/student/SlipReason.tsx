"use client";

import { NotebookPen } from "lucide-react";
import { useState, useTransition } from "react";

import { setMistakeReasonAction } from "@/app/(student)/learning-actions";
import { Select } from "@/components/ui/Select";
import { WriteError } from "@/components/ui/WriteError";
import { ERROR_TAGS } from "@/lib/assessment/marking";

/**
 * Shown under a wrong quick check. The answer has already put itself in the notebook, so there is
 * nothing to press; saying why it went wrong is optional and saves as soon as it is picked.
 */
export function SlipReason({ questionId }: { questionId: string }) {
  const [category, setCategory] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (value: string) => {
    setCategory(value);
    setSaved(false);
    setError(null);
    if (!value) return;
    startTransition(async () => {
      const result = await setMistakeReasonAction({ questionId, category: value }).catch(() => ({
        ok: false as const,
        error: "The server could not be reached.",
      }));
      if (result.ok) setSaved(true);
      else setError(result.error);
    });
  };

  return (
    <div className="mt-2 rounded-panel border border-subtle bg-sunken p-2.5 text-caption text-secondary">
      <p className="flex items-start gap-1.5">
        <NotebookPen aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
        This is in your mistake notebook. Another question on the same idea will come back so you can beat it.
      </p>
      <label className="mt-2 flex flex-wrap items-center gap-2">
        <span className="font-medium text-primary">What went wrong?</span>
        <Select
          value={category}
          onChange={(event) => save(event.target.value)}
          className="rounded-lg border border-strong bg-card px-2 py-1 text-caption text-primary"
        >
          <option value="">Pick a reason</option>
          {ERROR_TAGS.map((tag) => (
            <option key={tag.value} value={tag.value}>
              {tag.label}
            </option>
          ))}
        </Select>
        <span role="status" className="text-success-text">
          {pending ? "Saving" : saved ? "Saved" : ""}
        </span>
      </label>
      <WriteError error={error} onRetry={() => save(category)} pending={pending} className="mt-1.5" />
    </div>
  );
}
