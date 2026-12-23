"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Eye, EyeOff, Pin, PinOff } from "lucide-react";
import { useState } from "react";

import { setPassageStatusAction } from "@/app/(parent)/parent/(gated)/library/actions";
import { cn } from "@/lib/utils/cn";

type Status = "suggested" | "confirmed" | "pinned" | "hidden";

/** Pin a passage first in its lesson, or hide it from the learner. A refused write stays on screen. */
export function PassageStatusControls({ id, sha256, status }: { id: string; sha256: string; status: Status }) {
  const [current, setCurrent] = useState<Status>(status);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = async (next: "pinned" | "confirmed" | "hidden") => {
    setPending(true);
    setError(null);
    const result = await setPassageStatusAction({ id, status: next, sha256 }).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
    if (result.ok) setCurrent(next);
    else setError(result.error);
    setPending(false);
  };

  const button = "pressable inline-flex items-center gap-1 rounded-panel border px-2 py-1 text-caption font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line disabled:opacity-60";
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={pending}
          onClick={() => set(current === "pinned" ? "confirmed" : "pinned")}
          aria-pressed={current === "pinned"}
          className={cn(button, current === "pinned" ? "border-accent-line bg-accent-soft text-accent-text" : "border-subtle text-secondary")}
        >
          {current === "pinned" ? <PinOff aria-hidden="true" className="size-3.5" /> : <Pin aria-hidden="true" className="size-3.5" />}
          {current === "pinned" ? "Unpin" : "Pin"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => set(current === "hidden" ? "confirmed" : "hidden")}
          aria-pressed={current === "hidden"}
          className={cn(button, current === "hidden" ? "border-warning/40 bg-warning-soft text-warning-text" : "border-subtle text-secondary")}
        >
          {current === "hidden" ? <Eye aria-hidden="true" className="size-3.5" /> : <EyeOff aria-hidden="true" className="size-3.5" />}
          {current === "hidden" ? "Show" : "Hide"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-caption text-danger-text">
          <ErrorLine prefix="Not saved: " message={error} />
        </p>
      )}
    </div>
  );
}
