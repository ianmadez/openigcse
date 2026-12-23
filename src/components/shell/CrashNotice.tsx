"use client";

import { RotateCcw } from "lucide-react";

import { ErrorLine } from "@/components/ui/ErrorLine";

/** What a page shows when it fails to load: try once more, or send the error on. */
export function CrashNotice({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // In production the message is hidden and only the digest finds it in the server log.
  const message = error.digest ? `This page did not load (code ${error.digest}).` : `This page did not load: ${error.message}`;

  return (
    <div role="alert" className="surface mx-auto my-8 max-w-xl space-y-4 p-6">
      <h1 className="text-title font-semibold text-primary">Something went wrong</h1>
      <p className="text-[0.875rem] text-danger-text">
        <ErrorLine message={message} locked />
      </p>
      <button type="button" onClick={reset} className="btn-secondary pressable">
        <RotateCcw aria-hidden="true" className="size-4" strokeWidth={2} />
        Load the page again
      </button>
    </div>
  );
}
