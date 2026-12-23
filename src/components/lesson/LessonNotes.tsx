import { MathText } from "@/components/ui/MathText";
import { AlertTriangle, Lightbulb, Sparkles } from "lucide-react";

import { MathMarkdown } from "@/components/ui/MathMarkdown";
import { Status } from "@/components/ui/primitives";
import type { LessonNoteView } from "@/lib/data/lesson-notes";
import type { NoteBlock } from "@/lib/lesson-notes/schema";

type ChartBlock = Extract<NoteBlock, { type: "chart" }>;

/** A small bar or line chart drawn with design tokens, so it follows light and dark mode. */
function NoteChart({ block }: { block: ChartBlock }) {
  const W = 560;
  const H = 260;
  const pad = { l: 48, r: 16, t: 16, b: 44 };
  const max = Math.max(...block.points.map((p) => p.y), 0) || 1;
  const min = Math.min(...block.points.map((p) => p.y), 0);
  const span = max - min || 1;
  const step = (W - pad.l - pad.r) / block.points.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / span);
  const x = (i: number) => pad.l + step * i + step / 2;
  const ticks = [min, min + span / 2, max];

  return (
    <figure className="rounded-panel border border-subtle bg-card p-3">
      <figcaption className="mb-2 text-[0.8125rem] font-medium text-primary">{block.title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${block.title}: ${block.points.map((p) => `${p.x} ${p.y}`).join(", ")}`} className="w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-subtle" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-secondary text-[11px] tabular">
              {Number(t.toFixed(2))}
            </text>
          </g>
        ))}
        {block.kind === "bar"
          ? block.points.map((p, i) => (
              <rect key={i} x={x(i) - step * 0.32} width={step * 0.64} y={y(Math.max(p.y, 0))} height={Math.abs(y(p.y) - y(0))} rx={3} className="fill-accent" />
            ))
          : (
            <>
              <polyline points={block.points.map((p, i) => `${x(i)},${y(p.y)}`).join(" ")} fill="none" className="stroke-accent" strokeWidth={2.5} />
              {block.points.map((p, i) => (
                <circle key={i} cx={x(i)} cy={y(p.y)} r={3.5} className="fill-accent" />
              ))}
            </>
          )}
        {block.points.map((p, i) => (
          <text key={i} x={x(i)} y={H - pad.b + 16} textAnchor="middle" className="fill-secondary text-[11px]">
            {String(p.x)}
          </text>
        ))}
        <text x={(W + pad.l) / 2} y={H - 6} textAnchor="middle" className="fill-secondary text-[11px]">
          {block.xLabel}
        </text>
        <text x={12} y={H / 2} textAnchor="middle" transform={`rotate(-90 12 ${H / 2})`} className="fill-secondary text-[11px]">
          {block.yLabel}
        </text>
      </svg>
      {block.caption && <p className="mt-2 text-caption text-muted">{block.caption}</p>}
    </figure>
  );
}

function Block({ block }: { block: NoteBlock }) {
  switch (block.type) {
    case "explanation":
      return (
        <div>
          {block.heading && <h3 className="mb-1.5 font-display text-heading font-semibold text-primary"><MathText>{block.heading}</MathText></h3>}
          <MathMarkdown className="text-body text-secondary">{block.body}</MathMarkdown>
        </div>
      );
    case "key_terms":
      return (
        <div className="rounded-panel border border-subtle bg-sunken p-4">
          <p className="label mb-2">Key terms</p>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(7rem,auto)_1fr]">
            {block.terms.map((t) => (
              <div key={t.term} className="contents">
                <dt className="font-semibold text-primary"><MathText>{t.term}</MathText></dt>
                <dd className="text-secondary"><MathText>{t.meaning}</MathText></dd>
              </div>
            ))}
          </dl>
        </div>
      );
    case "worked_example":
      return (
        <div className="rounded-panel border border-accent-line bg-card p-4">
          <p className="label subject-ink mb-1.5">Worked example</p>
          <MathMarkdown className="font-medium text-primary">{block.question}</MathMarkdown>
          <ol className="mt-3 space-y-2">
            {block.steps.map((step, i) => (
              <li key={i} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[0.6875rem] font-semibold text-accent-text tabular">
                  {i + 1}
                </span>
                <MathMarkdown className="min-w-0 flex-1 text-secondary">{step}</MathMarkdown>
              </li>
            ))}
          </ol>
          <div className="mt-3 border-t border-subtle pt-3">
            <span className="text-caption font-semibold text-primary">Answer: </span>
            <MathMarkdown className="inline text-primary">{block.answer}</MathMarkdown>
          </div>
        </div>
      );
    case "mistakes":
      return (
        <div className="rounded-panel border border-warning/40 bg-warning-soft p-4">
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-warning-text">
            <AlertTriangle aria-hidden="true" className="size-4" strokeWidth={2} />
            Common mistakes
          </p>
          <ul className="list-disc space-y-1 pl-5 text-[0.875rem] text-warning-text">
            {block.items.map((item) => (
              <li key={item}>
                <MathMarkdown className="text-[0.875rem] text-warning-text [&_p]:m-0">{item}</MathMarkdown>
              </li>
            ))}
          </ul>
        </div>
      );
    case "exam_tip":
      return (
        <div className="rounded-panel border border-info/40 bg-info-soft p-4">
          <p className="mb-1 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-info-text">
            <Lightbulb aria-hidden="true" className="size-4" strokeWidth={2} />
            Exam tip
          </p>
          <MathMarkdown className="text-info-text">{block.body}</MathMarkdown>
        </div>
      );
    case "diagram":
      return (
        <figure className="rounded-panel border border-subtle bg-sunken p-3">
          {/* Static SVG through a data URI: rendered as an image, so nothing inside it can run. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(block.svg)}`} alt={block.alt} className="mx-auto w-full max-w-xl rounded-md" />
          <figcaption className="mt-2 text-center text-caption text-muted"><MathText>{block.caption}</MathText></figcaption>
        </figure>
      );
    case "chart":
      return <NoteChart block={block} />;
  }
}

/** The lesson's teaching notes, block by block. Drafts say so (rule 4) until a parent approves them. */
export function LessonNotes({ note }: { note: LessonNoteView }) {
  return (
    <article className="space-y-5 rounded-card border border-subtle bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles aria-hidden="true" className="size-4 subject-ink" strokeWidth={2} />
        <p className="text-[0.8125rem] font-semibold text-primary">Lesson notes</p>
        {note.status === "draft" ? <Status tone="warning">Draft, not yet checked by a parent</Status> : <Status tone="success">Checked</Status>}
      </div>
      <p className="font-display text-heading font-semibold leading-snug text-primary">{note.summary}</p>
      {note.blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </article>
  );
}
