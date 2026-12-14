"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils/cn";

export type SpinePart = { id: string; label: string };

/**
 * The lesson's parts as a spine: a vertical rail beside the lesson on wide screens, a sticky segmented bar on
 * phones. The part in view is "current", parts above it are "done". Links are plain anchors, so it works without
 * JavaScript and from the keyboard.
 */
export function LessonSpine({ parts }: { parts: SpinePart[] }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const sections = parts.map((part) => document.getElementById(part.id)).filter(Boolean) as HTMLElement[];
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0];
        if (top) setCurrent(Math.max(0, parts.findIndex((p) => p.id === top.target.id)));
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [parts]);

  const state = (index: number) => (index < current ? "done" : index === current ? "current" : "upcoming");
  const fill = parts.length > 1 ? (current / (parts.length - 1)) * 100 : 0;

  return (
    <>
      {/* Phones and tablets: sticky segmented bar under the app header. */}
      <nav aria-label="Lesson parts" className="sticky top-0 z-10 -mx-4 mb-4 border-b border-subtle bg-page/95 px-4 py-2 backdrop-blur lg:hidden">
        <ol className="flex gap-1">
          {parts.map((part, index) => (
            <li key={part.id} className="min-w-0 flex-1">
              <a
                href={`#${part.id}`}
                aria-current={index === current ? "step" : undefined}
                className="group block rounded-md px-1 pb-1 pt-1.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line"
              >
                <span
                  aria-hidden="true"
                  className={cn("mb-1 block h-1 rounded-full", index <= current ? "spine-fill" : "spine-track")}
                />
                <span
                  className={cn(
                    "block truncate text-[0.6875rem] font-medium",
                    index === current ? "subject-ink" : index < current ? "text-secondary" : "text-muted",
                  )}
                >
                  {part.label}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* Wide screens: the vertical spine. */}
      <nav aria-label="Lesson parts" className="sticky top-6 hidden self-start lg:block">
        <div className="relative pl-1">
          <span aria-hidden="true" className="spine-track absolute bottom-3 left-[0.9rem] top-3 w-0.5 rounded-full" />
          <span aria-hidden="true" className="spine-fill absolute left-[0.9rem] top-3 w-0.5 rounded-full" style={{ height: `calc((100% - 1.5rem) * ${fill / 100})` }} />
          <ol className="relative space-y-5">
            {parts.map((part, index) => (
              <li key={part.id}>
                <a
                  href={`#${part.id}`}
                  aria-current={index === current ? "step" : undefined}
                  className="flex items-center gap-3 rounded-md py-0.5 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line"
                >
                  <span
                    data-state={state(index)}
                    className="spine-node flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-[0.6875rem] font-semibold tabular"
                  >
                    {index + 1}
                  </span>
                  <span
                    className={cn(
                      "text-[0.8125rem] font-medium",
                      index === current ? "text-primary" : "text-muted hover:text-secondary",
                    )}
                  >
                    {part.label}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>
    </>
  );
}
