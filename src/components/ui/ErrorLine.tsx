"use client";

import { Copy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { keepError, needsReport } from "@/lib/utils/errors";

/** Pages a person can be stuck on before they are signed in or past the PIN. */
const OUTSIDE = /^\/(?:login|pair|parent\/onboarding|report-error)?(?:\/|$)/;

/**
 * An error message, inside whatever red line shows it. When the person can fix it, it is only the
 * message. When they cannot, the message is the way to report it: one press copies the error and
 * opens the report with everything filled in.
 */
export function ErrorLine({
  message,
  prefix = "",
  context,
  locked = false,
}: {
  message: string;
  /** Shown before the message, like "Not saved. ". */
  prefix?: string;
  /** What the person was working with when it failed, for the report. */
  context?: string;
  /** The parent area is still behind its PIN, so its own report page is too. */
  locked?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const reporting = /\/report$|^\/report-error$/.test(pathname);
  if (reporting || !needsReport(message)) return <>{prefix}{message}</>;

  const base = locked || OUTSIDE.test(pathname) ? "/report-error" : pathname.startsWith("/parent") ? "/parent/report" : "/report";
  // A new tab where leaving would lose work: an open paper, or a parent's half-filled form.
  const keepPage = pathname.startsWith("/parent") || pathname.startsWith("/assessments/");

  return (
    <Link
      href={`${base}?${new URLSearchParams({ from: pathname, error: "1" })}`}
      target={keepPage ? "_blank" : undefined}
      onClick={() => {
        void navigator.clipboard?.writeText(`${prefix}${message}`).catch(() => undefined);
        keepError({ message, page: `${pathname}${window.location.search}`, context });
      }}
      className="touch-target inline rounded-sm text-danger-text underline underline-offset-2"
    >
      {prefix}
      {message}{" "}
      <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold">
        <Copy aria-hidden="true" className="size-3.5" strokeWidth={2} />
        Copy error and report it
      </span>
    </Link>
  );
}
