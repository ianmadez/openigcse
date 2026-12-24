"use client";

import { Check, Send, Tag } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import { resolveMistakeAction } from "@/app/(student)/review/actions";
import { StepMeter } from "@/components/student/StepMeter";
import { ActionButton } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { MathText } from "@/components/ui/MathText";
import { EmptyState, Panel, Status } from "@/components/ui/primitives";
import { ScrollList } from "@/components/ui/ScrollList";
import { ERROR_TAGS } from "@/lib/assessment/marking";
import { DIFFICULTY_LABEL } from "@/lib/assessment/question";
import type { Mistake, RedoResult, Redo } from "@/lib/data/mistakes";
import { comesBack, redoMessage, reorder } from "@/lib/learning/resolve";
import { cn } from "@/lib/utils/cn";

const tagTone = {
  ConceptGap: "danger",
  CommandWordMisread: "warning",
  CalculationSlip: "info",
  IncompleteExplanation: "neutral",
  TimePressure: "neutral",
} as const;

/**
 * The notebook, sorted by what he can do about each entry: ready now, with a parent, coming back
 * on another day, and fixed.
 */
export function MistakeList({ mistakes, today }: { mistakes: Mistake[]; today: string }) {
  const ready = mistakes.filter((mistake) => mistake.state === "redo" || mistake.state === "correct");
  const waiting = mistakes.filter((mistake) => mistake.state === "waiting");
  const later = mistakes
    .filter((mistake) => mistake.state === "later")
    .sort((left, right) => (left.nextDueOn ?? "").localeCompare(right.nextDueOn ?? ""));
  const fixed = mistakes.filter((mistake) => mistake.state === "done");

  return (
    <div className="space-y-4">
      <Panel
        title={`Ready now (${ready.length})`}
        description="Each question is a new one on the idea you slipped on. Three right, on three different days, clears it, and they get harder as you go."
      >
        {ready.length === 0 ? (
          <EmptyState title="Nothing to fix today">
            {later[0] ? `The next one comes back ${comesBack(later[0].nextDueOn, today)}.` : "Everything here is fixed or with a parent."}
          </EmptyState>
        ) : (
          <ScrollList rows={4} label="Mistakes ready now" className="space-y-3">
            {ready.map((mistake) => (
              <ReadyItem key={`${mistake.id}-${mistake.redo?.questionId ?? "write"}`} mistake={mistake} today={today} />
            ))}
          </ScrollList>
        )}
      </Panel>

      {waiting.length > 0 && (
        <Panel title={`With a parent (${waiting.length})`} description="You have rewritten these. They move on once a parent has read them.">
          <ScrollList rows={5} label="Mistakes with a parent" className="divide-y divide-subtle">
            {waiting.map((mistake) => (
              <QuietItem key={mistake.id} mistake={mistake} note="Sent" />
            ))}
          </ScrollList>
        </Panel>
      )}

      {later.length > 0 && (
        <Panel title={`Coming back (${later.length})`} description="The gap is on purpose: remembering it days later is what makes it stick.">
          <ScrollList rows={6} label="Mistakes coming back" className="divide-y divide-subtle">
            {later.map((mistake) => (
              <QuietItem key={mistake.id} mistake={mistake} note={`Back ${comesBack(mistake.nextDueOn, today)}`} />
            ))}
          </ScrollList>
        </Panel>
      )}

      {fixed.length > 0 && (
        <Panel title={`Fixed (${fixed.length})`}>
          <ScrollList rows={5} label="Fixed mistakes" className="divide-y divide-subtle">
            {fixed.map((mistake) => (
              <QuietItem key={mistake.id} mistake={mistake} note={null} />
            ))}
          </ScrollList>
        </Panel>
      )}
    </div>
  );
}

function Heading({ mistake, streak }: { mistake: Mistake; streak: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="chip tabular">{mistake.objectiveCode}</span>
      <Status tone={tagTone[mistake.errorTag]}>
        <Tag aria-hidden="true" className="size-3" strokeWidth={2.2} />
        {ERROR_TAGS.find((tag) => tag.value === mistake.errorTag)?.label ?? mistake.errorTag}
      </Status>
      <StepMeter done={streak} />
    </div>
  );
}

function QuietItem({ mistake, note }: { mistake: Mistake; note: string | null }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0">
      <span className="min-w-0 flex-1 basis-56">
        <span className="chip tabular">{mistake.objectiveCode}</span>
        <span className="mt-1 line-clamp-2 text-caption leading-relaxed text-secondary">
          <MathText>{mistake.questionSnapshot}</MathText>
        </span>
      </span>
      {note ? (
        <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
          <StepMeter done={mistake.streak} />
          {note}
        </span>
      ) : (
        <Status tone="success">Fixed</Status>
      )}
    </li>
  );
}

/** What went wrong the first time: the question, what he put, and what the marks wanted. */
function FirstTime({ mistake }: { mistake: Mistake }) {
  return (
    <dl className="space-y-2 text-[0.8125rem] leading-relaxed">
      <div>
        <dt className="font-medium text-primary">The question</dt>
        <dd className="text-secondary"><MathText>{mistake.questionSnapshot}</MathText></dd>
      </div>
      {mistake.wrongAnswer && (
        <div>
          <dt className="font-medium text-primary">What you put</dt>
          <dd className="text-secondary"><MathText>{mistake.wrongAnswer}</MathText></dd>
        </div>
      )}
      {mistake.modelAnswer && (
        <div>
          <dt className="font-medium text-primary">What the marks wanted</dt>
          <dd className="text-secondary"><MathText>{mistake.modelAnswer}</MathText></dd>
        </div>
      )}
    </dl>
  );
}

function ReadyItem({ mistake, today }: { mistake: Mistake; today: string }) {
  const [streak, setStreak] = useState(mistake.streak);
  return (
    <li className="rounded-panel border border-subtle bg-card p-3.5">
      <Heading mistake={mistake} streak={streak} />
      {mistake.redo ? (
        <RedoQuestion mistake={mistake} redo={mistake.redo} today={today} onStreak={setStreak} />
      ) : (
        <Rewrite mistake={mistake} />
      )}
    </li>
  );
}

function RedoQuestion({
  mistake,
  redo,
  today,
  onStreak,
}: {
  mistake: Mistake;
  redo: Redo;
  today: string;
  onStreak: (streak: number) => void;
}) {
  const [option, setOption] = useState<string | null>(null);
  const [result, setResult] = useState<RedoResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // A question he has met before loses its letters and its order, so only the idea helps.
  const options = useMemo(
    () => (redo.seen ? reorder(redo.options, `${redo.questionId}${mistake.streak}${today}`) : redo.options),
    [redo, mistake.streak, today],
  );
  const right = result && !result.correct ? redo.options.find((item) => item.letter === result.correctOption) : null;

  const submit = () => {
    if (!option) return;
    setError(null);
    startTransition(async () => {
      const outcome = await resolveMistakeAction({ id: mistake.id, questionId: redo.questionId, option }).catch(() => ({
        ok: false as const,
        error: "The server could not be reached.",
      }));
      if (!outcome.ok) return setError(outcome.error);
      setResult(outcome);
      onStreak(outcome.streak);
    });
  };

  return (
    <>
      <fieldset className="mt-3" disabled={pending || result !== null}>
        <legend className="text-[0.9375rem] font-medium leading-snug text-primary">
          <span className="mb-1 block text-caption font-normal text-muted">
            {redo.seen ? "Asked again, answers moved round" : "New question, same idea"} · {DIFFICULTY_LABEL[redo.difficulty]}
          </span>
          <MathText>{redo.prompt}</MathText>
        </legend>
        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
          {options.map((item) => (
            <label
              key={item.letter}
              className={cn(
                "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[0.8125rem]",
                result === null && "pressable cursor-pointer",
                result && item.letter === result.correctOption
                  ? "border-success/40 bg-success-soft text-success-text"
                  : option === item.letter
                    ? "border-accent-line bg-accent-soft text-accent-text"
                    : "border-subtle text-secondary",
              )}
            >
              <input
                type="radio"
                name={`redo-${mistake.id}`}
                value={item.letter}
                checked={option === item.letter}
                onChange={() => setOption(item.letter)}
                className="mt-0.5"
              />
              <span>
                {!redo.seen && <span className="font-semibold">{item.letter}. </span>}
                <MathText>{item.text}</MathText>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {result === null ? (
        <ActionButton
          type="button"
          pending={pending}
          pendingLabel="Checking"
          disabled={!option}
          onClick={submit}
          icon={<Check aria-hidden="true" className="size-3.5" strokeWidth={2.4} />}
          className="mt-3 w-full sm:w-auto"
        >
          Check my answer
        </ActionButton>
      ) : (
        <div
          role="status"
          className={cn(
            "mt-3 rounded-panel border px-3 py-2 text-caption",
            result.correct ? "border-success/40 bg-success-soft text-success-text" : "border-warning/40 bg-warning-soft text-warning-text",
          )}
        >
          <p className="font-semibold">{redoMessage(result, today)}</p>
          {right && <p className="mt-0.5">The answer was: <MathText>{right.text}</MathText></p>}
          {result.explanation && <p className="mt-0.5"><MathText>{result.explanation}</MathText></p>}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-caption text-danger-text">
          <ErrorLine prefix="Not checked: " message={error} />
        </p>
      )}

      {/* To look back at, not to copy from: an old question asked again keeps its answer hidden until
          he has had his go, and it opens by itself after a miss. */}
      {(result !== null || !redo.seen) && (
        <details key={result ? "answered" : "asking"} open={result !== null && !result.correct} className="mt-3">
          <summary className="cursor-pointer text-caption font-medium text-accent-text">The one you got wrong</summary>
          <div className="mt-2 rounded-panel bg-sunken p-3">
            <FirstTime mistake={mistake} />
          </div>
        </details>
      )}
    </>
  );
}

function Rewrite({ mistake }: { mistake: Mistake }) {
  const [text, setText] = useState(mistake.correction ?? "");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    if (text.trim().length < 3) return setError("Write your answer first.");
    setError(null);
    startTransition(async () => {
      const outcome = await resolveMistakeAction({ id: mistake.id, correction: text }).catch(() => ({
        ok: false as const,
        error: "The server could not be reached.",
      }));
      if (outcome.ok) setSent(true);
      else setError(outcome.error);
    });
  };

  return (
    <div className="mt-3 space-y-3">
      <div className="rounded-panel bg-sunken p-3">
        <FirstTime mistake={mistake} />
      </div>
      {mistake.parentNote && !sent && (
        <p className="rounded-panel border border-warning/40 bg-warning-soft px-3 py-2 text-caption text-warning-text">
          <span className="font-semibold">Sent back to improve: </span>
          <MathText>{mistake.parentNote}</MathText>
        </p>
      )}
      {sent ? (
        <p role="status" className="flex items-center gap-1.5 text-caption text-success-text">
          <Check aria-hidden="true" className="size-3.5" strokeWidth={2.4} />
          Sent to a parent.
        </p>
      ) : (
        <div>
          <label htmlFor={`rewrite-${mistake.id}`} className="label">
            Answer it again, in your own words
          </label>
          <textarea
            id={`rewrite-${mistake.id}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
            maxLength={2000}
            className="field mt-1.5"
          />
          <ActionButton
            type="button"
            pending={pending}
            pendingLabel="Sending"
            onClick={submit}
            icon={<Send aria-hidden="true" className="size-3.5" strokeWidth={2.2} />}
            className="mt-2 w-full sm:w-auto"
          >
            Send to a parent
          </ActionButton>
          {error && (
            <p role="alert" className="mt-2 text-caption text-danger-text">
              <ErrorLine prefix="Not sent: " message={error} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}
