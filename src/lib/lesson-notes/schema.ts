import { z } from "zod";

/**
 * Teaching notes for one objective (teaching plan, Stage A). Written in Claude Code sessions as
 * lesson-notes/<subject code>/<objective code>.json, imported with `pnpm notes:import`, shown as Draft until a parent
 * approves them. Text fields accept Markdown with $...$ maths (rendered by MathMarkdown).
 */

const markdown = z.string().min(1).max(4000);

export const explanationBlock = z.object({ type: z.literal("explanation"), heading: z.string().max(120).optional(), body: markdown });

export const keyTermsBlock = z.object({
  type: z.literal("key_terms"),
  terms: z.array(z.object({ term: z.string().min(1).max(80), meaning: z.string().min(1).max(400) })).min(1).max(12),
});

export const workedExampleBlock = z.object({
  type: z.literal("worked_example"),
  question: markdown,
  steps: z.array(markdown).min(1).max(10),
  answer: markdown,
});

export const mistakesBlock = z.object({ type: z.literal("mistakes"), items: z.array(z.string().min(1).max(400)).min(1).max(6) });

export const examTipBlock = z.object({ type: z.literal("exam_tip"), body: markdown });

/** A diagram as a self-contained SVG. It is shown through an <img> data URI, so scripts inside it never run. */
export const diagramBlock = z.object({
  type: z.literal("diagram"),
  svg: z
    .string()
    .min(20)
    .max(20000)
    .refine((s) => s.trim().startsWith("<svg") && !/<script|on\w+=|javascript:/i.test(s), "SVG must be static"),
  caption: z.string().min(1).max(300),
  alt: z.string().min(1).max(400),
});

export const chartBlock = z.object({
  type: z.literal("chart"),
  kind: z.enum(["bar", "line"]),
  title: z.string().min(1).max(120),
  xLabel: z.string().max(60),
  yLabel: z.string().max(60),
  points: z.array(z.object({ x: z.union([z.string(), z.number()]), y: z.number() })).min(2).max(24),
  caption: z.string().max(300).optional(),
});

export const checkQuestion = z.object({
  prompt: z.string().min(5).max(600),
  options: z.array(z.string().min(1).max(240)).length(4),
  answer: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().min(5).max(600),
});

export const noteBlock = z.discriminatedUnion("type", [
  explanationBlock,
  keyTermsBlock,
  workedExampleBlock,
  mistakesBlock,
  examTipBlock,
  diagramBlock,
  chartBlock,
]);

export const lessonNote = z.object({
  objective_code: z.string().min(3),
  summary: z.string().min(10).max(300),
  blocks: z.array(noteBlock).min(2).max(16),
  checks: z.array(checkQuestion).min(2).max(6),
  sources: z.array(z.string().max(200)).max(8).default([]),
});

export type NoteBlock = z.infer<typeof noteBlock>;
export type LessonNote = z.infer<typeof lessonNote>;
export type CheckQuestion = z.infer<typeof checkQuestion>;
