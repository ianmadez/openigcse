import Link from "next/link";

import { NeedsSignIn } from "@/components/auth/NeedsSignIn";
import { ApproveUnitButton } from "@/components/parent/ApproveUnitButton";
import { NoteStatusButton } from "@/components/parent/NoteStatusButton";
import { EmptyState, PageHeading, Status } from "@/components/ui/primitives";
import { listLessonNotes, type LessonNoteListItem } from "@/lib/data/lesson-notes";
import { getSetupState } from "@/lib/data/session";
import { ScrollList } from "@/components/ui/ScrollList";

export const dynamic = "force-dynamic";

export const metadata = { title: "Lesson notes" };

/** "BI-0610-1.2.4" -> subject "0610", unit "1". */
function groupKey(code: string) {
  const [, subject = "", rest = ""] = code.split("-");
  return { subject, unit: rest.split(".")[0] ?? "" };
}

function groupNotes(notes: LessonNoteListItem[]) {
  const groups = new Map<string, { subject: string; unit: string; notes: LessonNoteListItem[] }>();
  for (const note of notes) {
    const { subject, unit } = groupKey(note.objectiveCode);
    const key = `${subject}|${unit}`;
    if (!groups.has(key)) groups.set(key, { subject, unit, notes: [] });
    groups.get(key)!.notes.push(note);
  }
  return [...groups.values()].sort((a, b) => a.subject.localeCompare(b.subject) || Number(a.unit) - Number(b.unit));
}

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
          <div className="space-y-5">
            {groupNotes(notes).map((group) => (
              <section key={`${group.subject}-${group.unit}`} aria-label={`${group.subject} unit ${group.unit}`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-heading font-semibold text-primary">
                    {group.subject} · Unit {group.unit}
                    <span className="ml-2 text-caption font-normal text-muted tabular">{group.notes.length} notes</span>
                  </h2>
                  <ApproveUnitButton
                    ids={group.notes.filter((n) => n.status === "draft").map((n) => n.id)}
                    label={`${group.subject} unit ${group.unit}`}
                  />
                </div>
                <ScrollList rows={6} label="Lesson notes" className="surface divide-y divide-subtle">
                  {group.notes.map((note) => (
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
                </ScrollList>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
