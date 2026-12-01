import { ExternalLink } from "lucide-react";

import type { LessonPlan } from "@/lib/planning/lesson";
import { cn } from "@/lib/utils/cn";

/** The five steps of a lesson, in order, with their minutes. Server-safe: no state. */
export function LessonPlanView({ plan, className }: { plan: LessonPlan; className?: string }) {
  return (
    <div className={cn("rounded-panel border border-subtle bg-sunken p-3", className)}>
      <p className="text-caption font-medium text-primary">{plan.goal}</p>
      <ol className="mt-2 space-y-2">
        {plan.steps.map((step, index) => (
          <li key={step.key} className="flex gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[0.6875rem] font-semibold text-accent-text tabular"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.8125rem] font-medium text-primary">
                {step.title} <span className="font-normal text-muted tabular">· {step.minutes} min</span>
              </p>
              <p className="text-caption leading-relaxed text-secondary">{step.detail}</p>
              {step.link && (
                <a
                  href={step.link.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-1 inline-flex items-center gap-1 text-caption font-medium text-accent-text underline"
                >
                  {step.link.label}
                  <ExternalLink aria-hidden="true" className="size-3" strokeWidth={2} />
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
