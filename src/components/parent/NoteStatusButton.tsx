"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { useState } from "react";

import { setNoteStatusAction } from "@/app/(parent)/parent/(gated)/notes/actions";
import { ActionButton } from "@/components/ui/Button";

/** Approve a draft note, or send an approved one back to draft. A refused write stays on screen. */
export function NoteStatusButton({ id, status }: { id: string; status: "draft" | "approved" }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = status === "draft" ? "approved" : "draft";

  return (
    <div className="flex flex-col items-end gap-1">
      <ActionButton
        type="button"
        variant={status === "draft" ? "primary" : "secondary"}
        pending={pending}
        pendingLabel="Saving"
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await setNoteStatusAction({ id, status: next }).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
          if (!result.ok) setError(result.error);
          setPending(false);
        }}
      >
        {status === "draft" ? "Approve" : "Back to draft"}
      </ActionButton>
      {error && (
        <p role="alert" className="text-caption text-danger-text">
          <ErrorLine prefix="Not saved: " message={error} />
        </p>
      )}
    </div>
  );
}
