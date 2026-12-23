import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { EmptyState, Panel, Status, SubjectDot } from "@/components/ui/primitives";
import { ScrollList } from "@/components/ui/ScrollList";
import { dueLabel, type HomeworkRow, type SetWork } from "@/lib/assessment/due";

/** The parent's daily homework round: a row per subject taught today, with what is out and what to do about it. */
export function HomeworkCheck({ rows, lessons }: { rows: HomeworkRow<SetWork>[]; lessons: { done: number; total: number } }) {
  const unset = rows.filter((row) => row.today && row.open.length === 0).length;
  const finished = lessons.total > 0 && lessons.done === lessons.total;
  const description =
    lessons.total === 0
      ? "Homework still out, and anything waiting for marks."
      : finished
        ? "Today's lessons are all done. Set homework on what was covered."
        : `${lessons.done} of ${lessons.total} lessons done today. Set homework now or once the day is over.`;

  return (
    <Panel
      title="Homework"
      description={description}
      action={
        rows.length > 0 ? <Status tone={unset > 0 ? "warning" : "success"}>{unset > 0 ? `${unset} to set` : "All set"}</Status> : undefined
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="Nothing out">
          No lessons today and no homework waiting.{" "}
          <Link href="/parent/assessments" className="text-accent-text underline">
            Set some work
          </Link>
        </EmptyState>
      ) : (
        <ScrollList rows={6} label="Homework by subject" className="divide-y divide-subtle">
          {rows.map((row) => (
            <li key={row.subjectCode} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-48">
                <p className="flex items-center gap-2 text-[0.875rem] font-medium text-primary">
                  <SubjectDot code={row.subjectCode} />
                  {row.subjectName}
                </p>
                {row.open.map(({ work, daysLeft }) => (
                  <Link
                    key={work.id}
                    href={`/parent/assessments/${work.id}`}
                    className={daysLeft < 0 ? "block text-caption text-danger-text underline" : "block text-caption text-secondary underline"}
                  >
                    {work.title}: {dueLabel(daysLeft).toLowerCase()}
                    {work.state === "in_progress" ? ", started" : ", not started"}
                  </Link>
                ))}
                {row.open.length === 0 && row.today && <p className="text-caption text-muted">None set</p>}
              </div>
              {row.toMark.map((work) => (
                <Link key={work.id} href={`/parent/marking-desk?assessment=${work.id}`} className="btn-secondary pressable shrink-0">
                  Mark {row.toMark.length > 1 ? work.title : "homework"}
                </Link>
              ))}
              {row.open.length === 0 && row.today && (
                <Link href={`/parent/assessments?kind=Homework&subject=${row.subjectCode}`} className="btn-primary pressable shrink-0">
                  Set homework
                  <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
                </Link>
              )}
            </li>
          ))}
        </ScrollList>
      )}
    </Panel>
  );
}
