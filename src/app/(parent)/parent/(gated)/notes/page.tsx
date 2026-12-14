import Link from "next/link";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { NoteStatusButton } from "@/components/parent/NoteStatusButton";
import { EmptyState, PageHeading, Status } from "@/components/ui/primitives";
import { listLessonNotes } from "@/lib/data/lesson-notes";
import { getSetupState } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export const metadata = { title: "Lesson notes" };

export default async function ParentNotesPage() {
  const state = await getSetupState();
  const heading = (
    <PageHeading eyebrow="Parent area" title="Lesson notes">
      Teaching notes written for each lesson. The learner sees a note straight away, marked Draft until you approve it.
      Read it on the lesson page, then approve it here.
    </PageHeading>
  );

  if (state.status !== "configured") {
    return (
      <>
        {heading}
        <NeedsSignIn reason={state.status === "signed-out" ? "signed-out" : "no-household"} />
      </>
    );
  }

  const notes = await listLessonNotes();
  const drafts = notes.filter((n) => n.status === "draft").length;

  return (
    <>
      {heading}
      {notes.length === 0 ? (
        <EmptyState title="No notes yet">Notes appear here once they are imported for a subject.</EmptyState>
      ) : (
        <>
          <p className="mb-3 text-caption text-secondary tabular">
            {notes.length} notes · {drafts} waiting for review
          </p>
          <ul className="surface divide-y divide-subtle">
            {notes.map((note) => (
              <li key={note.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip tabular">{note.objectiveCode}</span>
                    {note.status === "draft" ? <Status tone="warning">Draft</Status> : <Status tone="success">Approved</Status>}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[0.875rem] font-medium text-primary">{note.summary}</p>
                  <p className="mt-0.5 line-clamp-1 text-caption text-muted">{note.objectiveText}</p>
                  <Link href={`/learn/${encodeURIComponent(note.objectiveCode)}#read`} className="mt-1.5 inline-block text-caption font-medium text-accent-text underline">
                    Read it on the lesson page
                  </Link>
                </div>
                <NoteStatusButton id={note.id} status={note.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
