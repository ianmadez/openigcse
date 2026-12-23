"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { autoBuildWeekAction } from "@/app/(parent)/parent/(gated)/timetable/actions";
import { ActionButton } from "@/components/ui/Button";

/** One press lays out the school week from the enrolled subjects. */
export function AutoWeekButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1">
      <ActionButton
        type="button"
        pending={pending}
        pendingLabel="Building"
        icon={<Wand2 aria-hidden="true" className="size-4" strokeWidth={2.2} />}
        onClick={() =>
          startTransition(async () => {
            const result = await autoBuildWeekAction(false).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
            if (!result.ok) setError(result.error);
            else router.refresh();
          })
        }
      >
        Build it for me
      </ActionButton>
      {error && <p className="text-caption text-danger-text"><ErrorLine message={error} /></p>}
    </div>
  );
}
