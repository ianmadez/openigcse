"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Trash2 } from "lucide-react";
import { useState } from "react";

import { removeBookAction } from "@/app/(parent)/parent/(gated)/library/actions";

/** Removes a book added from the app, and only its own passages. A refused write stays on screen. */
export function RemoveBookButton({ bookId, title }: { bookId: string; title: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        aria-label={`Remove ${title}`}
        onClick={async () => {
          if (!window.confirm(`Remove "${title}" and the passages it added to lessons?`)) return;
          setPending(true);
          const result = await removeBookAction({ bookId }).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
          if (!result.ok) setError(result.error);
          setPending(false);
        }}
        className="pressable rounded-panel border border-subtle p-2 text-muted hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line disabled:opacity-60"
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
      {error && (
        <p role="alert" className="text-caption text-danger-text">
          <ErrorLine message={error} />
        </p>
      )}
    </div>
  );
}
