"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { useState } from "react";

import { approveNotesAction } from "@/app/(parent)/parent/(gated)/notes/actions";
import { ActionButton } from "@/components/ui/Button";

/** Approves every draft in one unit. Spot-check a few notes on their lesson pages first. */
export function ApproveUnitButton({ ids, label }: { ids: string[]; label: string }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  if (ids.length === 0) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <ActionButton
        type="button"
        variant="secondary"
        pending={pending}
        pendingLabel="Approving"
        onClick={async () => {
          if (!window.confirm(`Approve all ${ids.length} draft notes in ${label}?`)) return;
          setPending(true);
          const result = await approveNotesAction({ ids }).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
          setMessage(result.ok ? { ok: true, text: `${result.count} approved` } : { ok: false, text: `Not saved: ${result.error}` });
          setPending(false);
        }}
      >
        Approve all {ids.length} drafts
      </ActionButton>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-caption text-success-text" : "text-caption text-danger-text"}>
          {message.ok ? message.text : <ErrorLine message={message.text} />}
        </p>
      )}
    </div>
  );
}
