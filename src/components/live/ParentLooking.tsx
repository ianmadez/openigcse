"use client";

import { ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Tells a parent, on every learner page, whose side they are on. It never stands in the way of the page. */
export function ParentLooking({ learnerName }: { learnerName: string }) {
  // Messages already says so in place of the conversation.
  if (usePathname().startsWith("/messages")) return null;

  return (
    <aside
      aria-label="Signed in as the parent"
      className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel border border-info/40 bg-info-soft px-3 py-2 text-caption text-info-text"
    >
      <Eye aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
      <p className="min-w-0 flex-1 basis-60">
        <span className="font-semibold">You are signed in as the parent, looking at {learnerName}&apos;s side.</span> Look around
        freely: answers and study time only count from {learnerName}&apos;s own device.
      </p>
      <Link href="/parent" className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
        <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
        Back to the parent area
      </Link>
    </aside>
  );
}
