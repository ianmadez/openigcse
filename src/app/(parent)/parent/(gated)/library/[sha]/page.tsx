import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PassageStatusControls } from "@/components/parent/PassageStatusControls";
import { PageHeading, Status } from "@/components/ui/primitives";
import { getBookPassages } from "@/lib/data/library";
import { ScrollList } from "@/components/ui/ScrollList";

export const dynamic = "force-dynamic";

export const metadata = { title: "Book" };

const STATUS = {
  pinned: { tone: "accent", label: "Pinned" },
  confirmed: { tone: "success", label: "Shown" },
  suggested: { tone: "neutral", label: "Also in library" },
  hidden: { tone: "warning", label: "Hidden" },
} as const;

/** One book's passages, lesson by lesson. Open a lesson to read the pages in place; pin or hide each passage. */
export default async function BookPage({ params }: { params: Promise<{ sha: string }> }) {
  const { sha } = await params;
  if (!/^[0-9a-f]{64}$/.test(sha)) notFound();
  const { title, rows } = await getBookPassages(sha);
  if (rows.length === 0) notFound();

  return (
    <>
      <Link href="/parent/library" className="mb-4 inline-flex items-center gap-1.5 text-caption font-medium text-secondary hover:text-primary">
        <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
        Library
      </Link>
      <PageHeading eyebrow="Book" title={title}>
        {rows.length} passages across {new Set(rows.map((r) => r.objectiveCode)).size} lessons. Pin a passage to show it first in its
        lesson, or hide it.
      </PageHeading>

      <ScrollList rows={10} label="Passages" className="surface divide-y divide-subtle">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip tabular">{row.objectiveCode}</span>
                <span className="text-caption text-muted tabular">
                  {row.kind === "practice" ? "Exercises" : "Reading"} · {row.pageStart === row.pageEnd ? `p. ${row.pageStart}` : `pp. ${row.pageStart}–${row.pageEnd}`}
                </span>
                <Status tone={STATUS[row.status].tone}>{STATUS[row.status].label}</Status>
              </div>
              <Link
                href={`/learn/${encodeURIComponent(row.objectiveCode)}#${row.kind === "practice" ? "try" : "read"}`}
                className="mt-1 line-clamp-1 text-[0.875rem] text-primary underline-offset-2 hover:underline"
              >
                {row.objectiveText}
              </Link>
              {row.heading && <p className="line-clamp-1 text-caption text-muted">{row.heading}</p>}
            </div>
            <PassageStatusControls id={row.id} sha256={sha} status={row.status} />
          </li>
        ))}
      </ScrollList>
    </>
  );
}
