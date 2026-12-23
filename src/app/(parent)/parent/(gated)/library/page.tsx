import Link from "next/link";
import { ChevronRight, ImageIcon } from "lucide-react";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { BookUploader } from "@/components/parent/BookUploader";
import { RemoveBookButton } from "@/components/parent/RemoveBookButton";
import { EmptyState, PageHeading, Status, SubjectChip } from "@/components/ui/primitives";
import { getEnrolledCurriculum } from "@/lib/data/curriculum";
import { getLibraryOverview, listLibraryBooks } from "@/lib/data/library";
import { getSetupState } from "@/lib/data/session";
import { ScrollList } from "@/components/ui/ScrollList";

export const dynamic = "force-dynamic";

export const metadata = { title: "Library" };

const KIND: Record<string, string> = {
  textbooks: "Textbook",
  workbooks: "Workbook",
  notes: "Notes",
  guides: "Exam guide",
  papers: "Past papers",
  other: "Other",
};

export default async function ParentLibraryPage() {
  const state = await getSetupState();
  const heading = (
    <PageHeading eyebrow="Parent area" title="Library">
      The books your lessons draw on. Open a book to see which pages go with which lesson, and pin or hide them.
    </PageHeading>
  );
  if (state.status !== "configured" || !state.activeTermId) {
    return (
      <>
        {heading}
        <NeedsSignIn reason={state.status === "signed-out" ? "signed-out" : "no-household"} />
      </>
    );
  }

  const [overview, uploads, curriculum] = await Promise.all([
    getLibraryOverview(),
    listLibraryBooks(),
    getEnrolledCurriculum(state.learnerId, state.activeTermId),
  ]);
  const names = new Map(curriculum.map((s) => [s.subjectCode, s.subjectName]));
  const uploadBySha = new Map(uploads.map((b) => [b.sha256, b]));
  const bySubject = new Map<string, typeof overview>();
  for (const row of overview) bySubject.set(row.subjectCode, [...(bySubject.get(row.subjectCode) ?? []), row]);

  return (
    <>
      {heading}

      <section aria-labelledby="add-book" className="mb-8">
        <h2 id="add-book" className="mb-2 font-display text-heading font-semibold text-primary">
          Add a book
        </h2>
        <BookUploader subjects={curriculum.map((s) => ({ code: s.subjectCode, name: s.subjectName }))} />
      </section>

      {uploads.some((b) => b.status !== "ready") && (
        <p className="mb-4 text-caption text-warning-text">
          {uploads.filter((b) => b.status !== "ready").length} upload did not finish. Add the same PDF again to retry.
        </p>
      )}

      {overview.length === 0 ? (
        <EmptyState title="No books yet">Add a PDF above and its pages are matched to your lessons.</EmptyState>
      ) : (
        <div className="space-y-6">
          {[...bySubject.entries()].map(([code, books]) => (
            <section key={code} aria-label={names.get(code) ?? code}>
              <div className="mb-2">
                <SubjectChip code={code} name={names.get(code) ?? code} />
              </div>
              <ScrollList rows={10} label="Books" className="surface divide-y divide-subtle">
                {books.map((book) => {
                  const upload = uploadBySha.get(book.sha256);
                  return (
                    <li key={book.sha256} className="flex items-center gap-3 p-3 sm:p-4">
                      <Link href={`/parent/library/${book.sha256}`} className="group flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.9375rem] font-medium text-primary group-hover:underline">{book.title}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-muted tabular">
                            <span>{KIND[book.category] ?? book.category}</span>
                            <span>· {book.lessons} lessons</span>
                            {book.hasImages && (
                              <span className="inline-flex items-center gap-1">
                                · <ImageIcon aria-hidden="true" className="size-3" /> pages
                              </span>
                            )}
                            {upload && <Status tone="accent">Added here</Status>}
                          </span>
                        </span>
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
                      </Link>
                      {upload && <RemoveBookButton bookId={upload.id} title={book.title} />}
                    </li>
                  );
                })}
              </ScrollList>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
