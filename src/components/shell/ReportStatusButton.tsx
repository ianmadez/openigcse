"use client";

import { useState } from "react";

import { setProblemReportStatusAction } from "@/app/report-actions";
import { ActionButton } from "@/components/ui/Button";
import { WriteError } from "@/components/ui/WriteError";

/** Parent only: moves a report between Open and Resolved. */
export function ReportStatusButton({ id, status }: { id: string; status: "open" | "resolved" }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setPending(true);
    setError(null);
    const result = await setProblemReportStatusAction({ id, status: status === "open" ? "resolved" : "open" }).catch(() => ({
      ok: false as const,
      error: "The server could not be reached.",
    }));
    if (!result.ok) setError(result.error);
    setPending(false);
  };

  return (
    <div className="mt-2.5">
      <ActionButton type="button" variant="secondary" pending={pending} pendingLabel="Saving" onClick={() => void save()}>
        {status === "open" ? "Mark resolved" : "Reopen"}
      </ActionButton>
      <WriteError error={error} onRetry={() => void save()} pending={pending} className="mt-2" />
    </div>
  );
}
