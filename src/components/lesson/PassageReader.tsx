"use client";

import { BookOpen, ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import type { PassageView } from "@/lib/data/lesson-page";
import { cn } from "@/lib/utils/cn";

function pagesLabel(p: Pick<PassageView, "pageStart" | "pageEnd">) {
  return p.pageStart === p.pageEnd ? `p. ${p.pageStart}` : `pp. ${p.pageStart}–${p.pageEnd}`;
}

/**
 * Textbook passages for one lesson part. One tab per passage (book and pages); page images when the passage has
 * them, otherwise the extracted text, collapsed to a readable height.
 */
export function PassageReader({ passages, label }: { passages: PassageView[]; label: string }) {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const baseId = useId();
  const passage = passages[active];
  if (!passage) return null;

  return (
    <div className="overflow-hidden rounded-card border border-subtle bg-card shadow-card">
      {passages.length > 1 && (
        <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-subtle bg-sunken px-2 pt-2">
          {passages.map((p, index) => (
            <button
              key={p.id}
              id={`${baseId}-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-controls={`${baseId}-panel`}
              onClick={() => {
                setActive(index);
                setExpanded(false);
              }}
              className={cn(
                "shrink-0 rounded-t-panel border border-b-0 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line",
                index === active ? "border-subtle bg-card" : "border-transparent text-muted hover:text-secondary",
              )}
            >
              <span className={cn("block max-w-[14rem] truncate text-[0.8125rem] font-medium", index === active ? "text-primary" : "")}>
                {p.bookTitle}
              </span>
              <span className="block text-[0.6875rem] tabular">
                {pagesLabel(p)}
                {p.isMainBook ? " · main book" : ""}
              </span>
            </button>
          ))}
        </div>
      )}

      <div id={`${baseId}-panel`} role={passages.length > 1 ? "tabpanel" : undefined} aria-labelledby={passages.length > 1 ? `${baseId}-tab-${active}` : undefined} className="p-4">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <BookOpen aria-hidden="true" className="size-4 shrink-0 self-center text-muted" strokeWidth={2} />
          <p className="text-[0.8125rem] font-medium text-primary">{passage.bookTitle}</p>
          <p className="text-caption text-muted tabular">{pagesLabel(passage)}</p>
          {passage.heading && <p className="w-full truncate text-caption text-muted">{passage.heading}</p>}
        </div>

        {passage.images.length > 0 ? (
          <div className="space-y-3">
            {passage.images.map((image) => (
              <a key={image.page} href={image.url} target="_blank" rel="noreferrer noopener" className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line">
                {/* Signed, short-lived URLs from a private bucket, so next/image optimisation is not used. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={`${passage.bookTitle}, page ${image.page}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full rounded-panel border border-subtle bg-card"
                />
              </a>
            ))}
            <p className="text-caption text-muted">Tap a page to open it full size.</p>
          </div>
        ) : (
          <div>
            <div className={cn("relative max-w-prose", !expanded && "max-h-[20rem] overflow-hidden")}>
              <div className="space-y-3">
                {passage.blocks.map((block, i) =>
                  block.type === "heading" ? (
                    <h4 key={i} className="pt-1 font-display text-[0.9375rem] font-semibold text-primary">
                      {block.text}
                    </h4>
                  ) : block.type === "item" ? (
                    <p key={i} className="relative pl-4 text-[0.9375rem] leading-relaxed text-secondary">
                      <span aria-hidden="true" className="absolute left-0 top-[0.6em] size-1.5 rounded-full bg-accent" />
                      {block.text}
                    </p>
                  ) : (
                    <p key={i} className="text-[0.9375rem] leading-relaxed text-secondary">
                      {block.text}
                    </p>
                  ),
                )}
              </div>
              {!expanded && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
              )}
            </div>
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              className="mt-2 inline-flex items-center gap-1 text-caption font-medium text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line"
            >
              {expanded ? "Show less" : "Read more"}
              <ChevronDown aria-hidden="true" className={cn("size-3.5 transition-transform", expanded && "rotate-180")} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
