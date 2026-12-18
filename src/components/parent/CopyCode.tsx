"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** A device's standing sign-in code, copied with one tap. */
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="btn-ghost whitespace-nowrap"
      title="Enter this on the device's pairing screen to sign back in"
      aria-label={`Sign-in code ${code}. ${copied ? "Copied" : "Copy"}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          window.prompt("Copy this code", code);
        }
      }}
    >
      <span className="tabular font-semibold tracking-[0.2em] text-primary">
        {code.slice(0, 3)} {code.slice(3)}
      </span>
      {copied ? (
        <Check aria-hidden="true" className="size-4 text-accent-text" strokeWidth={2} />
      ) : (
        <Copy aria-hidden="true" className="size-4" strokeWidth={2} />
      )}
    </button>
  );
}
