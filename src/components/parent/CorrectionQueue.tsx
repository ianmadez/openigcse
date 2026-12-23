"use client";

import { MathText } from "@/components/ui/MathText";
import { Check } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { approveCorrectionAction } from "@/app/(parent)/parent/(gated)/correction-actions";
import { ActionButton } from "@/components/ui/Button";
import { WriteError } from "@/components/ui/WriteError";
import { EmptyState } from "@/components/ui/primitives";
import type { Mistake } from "@/lib/data/mistakes";
import { ScrollList } from "@/components/ui/ScrollList";

/** Written corrections the learner sent for mistakes that have no question to retry. */
export function CorrectionQueue({ items }: { items: Mistake[] }) {
  const [approved, setApproved] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const last = useRef<(() => void) | null>(null);
  const waiting = items.filter((item) => !approved.includes(item.id));

  if (waiting.length === 0) {
    return <EmptyState title="No corrections waiting">The learner's written corrections appear here for you to accept.</EmptyState>;
  }

  const approve = (id: string) => {
    last.current = () => approve(id);
    setError(null);
    startTransition(async () => {
      const result = await approveCorrectionAction(id);
      if (result.ok) setApproved((list) => [...list, id]);
      else setError(result.error);
    });
  };

  return (
    <>
      <ScrollList rows={5} label="Corrections waiting" className="divide-y divide-subtle">
        {waiting.map((item) => (
          <li key={item.id} className="py-3 first:pt-0 last:pb-0">
            <p className="chip tabular inline-block">{item.objectiveCode}</p>
            <p className="mt-2 text-caption text-muted">Question: <MathText>{item.questionSnapshot}</MathText></p>
            <p className="mt-1 text-[0.875rem] leading-relaxed text-primary"><MathText>{item.correction}</MathText></p>
            <ActionButton
              type="button"
              pending={pending}
              pendingLabel="Saving"
              variant="secondary"
              onClick={() => approve(item.id)}
              icon={<Check aria-hidden="true" className="size-3.5" strokeWidth={2.4} />}
              className="mt-2"
            >
              Accept correction
            </ActionButton>
          </li>
        ))}
      </ScrollList>
      <WriteError error={error} onRetry={() => last.current?.()} pending={pending} className="mt-3" />
    </>
  );
}
