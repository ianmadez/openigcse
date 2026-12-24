import { STEPS } from "@/lib/learning/resolve";
import { cn } from "@/lib/utils/cn";

/** Three pips: how many right answers a mistake has had out of the three that clear it. */
export function StepMeter({ done }: { done: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-muted tabular">
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: STEPS }, (_, index) => (
          <span key={index} className={cn("h-1.5 w-4 rounded-full", index < done ? "bg-success" : "bg-sunken ring-1 ring-inset ring-strong/40")} />
        ))}
      </span>
      {done} of {STEPS}
    </span>
  );
}
