"use client";

import { Check, Undo2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { reviewCorrectionAction } from "@/app/(parent)/parent/(gated)/correction-actions";
import { ActionButton } from "@/components/ui/Button";
import { MathText } from "@/components/ui/MathText";
import { EmptyState } from "@/components/ui/primitives";
import { ScrollList } from "@/components/ui/ScrollList";
import { WriteError } from "@/components/ui/WriteError";
import type { Mistake } from "@/lib/data/mistakes";

/** Answers the learner has rewritten, next to what the marks wanted, to accept or send back. */
export function CorrectionQueue({ items }: { items: Mistake[] }) {
  const [settled, setSettled] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const waiting = items.filter((item) => !settled.includes(item.id));

  return (
    <>
      {waiting.length === 0 ? (
        <EmptyState title="No corrections waiting">Answers the learner rewrites after losing marks appear here to read.</EmptyState>
      ) : (
        <ScrollList rows={3} label="Corrections waiting" className="divide-y divide-subtle">
          {waiting.map((item) => (
            <CorrectionItem
              key={item.id}
              item={item}
              onSettled={(text) => {
                setSettled((list) => [...list, item.id]);
                setMessage(text);
              }}
            />
          ))}
        </ScrollList>
      )}
      <p role="status" className={message ? "mt-3 text-caption text-success-text" : "sr-only"}>
        {message ?? ""}
      </p>
    </>
  );
}

function CorrectionItem({ item, onSettled }: { item: Mistake; onSettled: (message: string) => void }) {
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const last = useRef(true);

  const decide = (accept: boolean) => {
    last.current = accept;
    setError(null);
    startTransition(async () => {
      const result = await reviewCorrectionAction({ id: item.id, accept, note }).catch(() => ({
        ok: false as const,
        error: "The server could not be reached.",
      }));
      if (result.ok) onSettled(result.message);
      else setError(result.error);
    });
  };

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <p className="chip tabular inline-block">{item.objectiveCode}</p>
      <dl className="mt-2 space-y-1.5 text-caption leading-relaxed text-secondary">
        <div>
          <dt className="inline font-medium text-primary">Question: </dt>
          <dd className="inline"><MathText>{item.questionSnapshot}</MathText></dd>
        </div>
        {item.wrongAnswer && (
          <div>
            <dt className="inline font-medium text-primary">First answer: </dt>
            <dd className="inline"><MathText>{item.wrongAnswer}</MathText></dd>
          </div>
        )}
        {item.modelAnswer && (
          <div>
            <dt className="inline font-medium text-primary">The marks wanted: </dt>
            <dd className="inline"><MathText>{item.modelAnswer}</MathText></dd>
          </div>
        )}
      </dl>
      <div className="mt-2 rounded-panel bg-sunken p-3">
        <p className="label">New answer</p>
        <p className="mt-1 text-[0.875rem] leading-relaxed text-primary"><MathText>{item.correction ?? ""}</MathText></p>
      </div>

      {sendingBack && (
        <div className="mt-2">
          <label htmlFor={`note-${item.id}`} className="label">What is still missing?</label>
          <textarea id={`note-${item.id}`} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={1000} className="field mt-1.5" />
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {sendingBack ? (
          <>
            <ActionButton type="button" pending={pending} pendingLabel="Sending" disabled={note.trim().length < 3} onClick={() => decide(false)} icon={<Undo2 aria-hidden="true" className="size-3.5" strokeWidth={2.2} />}>
              Send back
            </ActionButton>
            <button type="button" className="btn-ghost pressable" disabled={pending} onClick={() => setSendingBack(false)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <ActionButton type="button" pending={pending} pendingLabel="Saving" onClick={() => decide(true)} icon={<Check aria-hidden="true" className="size-3.5" strokeWidth={2.4} />}>
              Accept
            </ActionButton>
            <button type="button" className="btn-secondary pressable" disabled={pending} onClick={() => setSendingBack(true)}>
              <Undo2 aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
              Send back with a note
            </button>
          </>
        )}
      </div>
      <WriteError error={error} onRetry={() => decide(last.current)} pending={pending} className="mt-2" />
    </li>
  );
}
