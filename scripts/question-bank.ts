#!/usr/bin/env node
/**
 * The question bank written in sessions: question-bank/<subject code>/<batch>.json -> question_templates.
 *
 *   pnpm bank todo  [--size=110]      briefs for writers in raw-library/_index/bank/<code>-NN.json (reads the target's bank)
 *   pnpm bank check [--subject=0610]  validates every file: format, codes, maths, duplicates, tell-tale options
 *   pnpm bank blind [--subject=0610]  papers without answers in raw-library/_index/bank/blind/, for an independent solver
 *   pnpm bank marks [--subject=0610]  compares the solver's answers with the keys and lists every disagreement
 *   pnpm bank import [--subject=0610] [--dry-run]
 *
 * Add OPENIGCSE_TARGET=production for the live project. Procedure: docs/question-bank-writing.md.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import katex from "katex";
import { z } from "zod";

import { loadEnv } from "./lib/env";

const ROOT = path.resolve("question-bank");
const WORK = path.resolve("raw-library/_index/bank");
const LETTERS = ["A", "B", "C", "D"] as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const question = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("MCQ"),
    objective_code: text(40),
    difficulty: z.enum(["Intro", "Standard", "ExamLevel"]),
    prompt: text(900),
    options: z.array(text(240)).length(4),
    answer: z.enum(LETTERS),
    explanation: text(600),
  }).strict(),
  z.object({
    kind: z.enum(["ShortAnswer", "CalculationTemplate"]),
    objective_code: text(40),
    difficulty: z.enum(["Intro", "Standard", "ExamLevel"]),
    prompt: text(1500),
    marks: z.number().int().min(1).max(25),
    model_answer: text(3000),
    mark_scheme: text(2500),
  }).strict(),
  z.object({
    kind: z.literal("Structured"),
    objective_code: text(40),
    difficulty: z.enum(["Intro", "Standard", "ExamLevel"]),
    prompt: text(2500),
    parts: z.array(z.object({ label: text(8), prompt: text(1200), marks: z.number().int().min(1).max(20) }).strict()).min(2).max(6),
    model_answer: text(4000),
    mark_scheme: text(3000),
  }).strict(),
]);
type Question = z.infer<typeof question>;
type Entry = { q: Question; file: string; index: number; key: string };

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = arg("subject");
const flat = (value: string) => value.replace(/\s+/g, " ").trim();
const loose = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function packages() {
  const root = path.resolve("curriculum-packages");
  return readdirSync(root).map((dir) => ({
    code: dir.slice(0, 4),
    objectives: JSON.parse(readFileSync(path.join(root, dir, "objectives.json"), "utf8")) as Array<{
      objective_code: string; objective_text: string; command_word?: string; tier: string; topic_code: string; supplement_text?: string | null;
    }>,
    topics: JSON.parse(readFileSync(path.join(root, dir, "topics.json"), "utf8")) as Array<{ topic_code: string; name: string; subtopics?: Array<{ topic_code: string; name: string }> }>,
  }));
}

function subjects() {
  return existsSync(ROOT) ? readdirSync(ROOT).filter((code) => /^\d{4}$/.test(code) && (!only || code === only)) : [];
}

function load(code: string, problems: string[]): Entry[] {
  const out: Entry[] = [];
  for (const file of readdirSync(path.join(ROOT, code)).filter((f) => f.endsWith(".json")).sort()) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(path.join(ROOT, code, file), "utf8"));
    } catch (error) {
      problems.push(`${code}/${file}: not JSON: ${(error as Error).message}`);
      continue;
    }
    if (!Array.isArray(raw)) { problems.push(`${code}/${file}: must be an array`); continue; }
    raw.forEach((row, index) => {
      const parsed = question.safeParse(row);
      if (!parsed.success) {
        problems.push(`${code}/${file} #${index}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
        return;
      }
      const q = parsed.data;
      const key = createHash("sha256").update(q.objective_code + flat(q.prompt) + (q.kind === "MCQ" ? [...q.options].sort().join("|") : "")).digest("hex").slice(0, 10);
      out.push({ q, file, index, key });
    });
  }
  return out;
}

const strings = (q: Question) =>
  q.kind === "MCQ" ? [q.prompt, ...q.options, q.explanation]
    : [q.prompt, ...(q.kind === "Structured" ? q.parts.map((p) => p.prompt) : []), q.model_answer, q.mark_scheme];

function faults(q: Question): string[] {
  const out: string[] = [];
  for (const value of strings(q)) {
    // A single backslash in JSON turns \frac into a form feed and \times into a tab.
    if (/[\u0000-\u0009\u000b-\u001f]/.test(value)) out.push("control character: write LaTeX with two backslashes in JSON");
    if (value.includes("\u2014")) out.push("em dash");
    if (/^\s*\|.*\|\s*$/m.test(value)) out.push("table: write the data as a sentence or a list on separate lines");
    if (/\b(?:diagram|figure|graph|map|photograph|table|image) (?:above|below|shows)|\bshown (?:above|below)|\b(?:look at|study) the (?:diagram|figure|graph|map|photo)/i.test(value)) out.push("refers to a picture that is not there");
    const dollars = value.replace(/\\\$/g, "").split("$");
    if (dollars.length % 2 === 0) out.push("unbalanced $ (write money as \\\\$5)");
    else {
      dollars.forEach((piece, i) => {
        if (i % 2 === 1) {
          try { katex.renderToString(piece, { throwOnError: true, strict: false }); } catch (error) { out.push(`maths does not parse: ${(error as Error).message.slice(0, 90)}`); }
        } else if (/\\[a-zA-Z]{2,}/.test(piece)) out.push("LaTeX outside $...$");
      });
    }
  }
  if (q.kind === "MCQ") {
    if (new Set(q.options.map(flat)).size !== 4) out.push("two options are the same");
    if (q.options.some((o) => /\b(?:all|none|both|neither) of (?:the above|these)|\b[ABCD] and [ABCD]\b(?! (?:are|is))|^(?:both|neither) [A-D]\b/i.test(o))) out.push("option refers to other options");
    if (/\b(?:option|answer|choice) [A-D]\b/.test(q.explanation)) out.push("explanation names an option letter (options are reordered)");
    if (/\bnot\b/.test(q.prompt.split("?")[0] ?? "") && /^which/i.test(q.prompt) && !/\bnot\b/i.test(q.prompt)) out.push("unclear negative");
  } else {
    const total = q.kind === "Structured" ? q.parts.reduce((sum, p) => sum + p.marks, 0) : q.marks;
    if (total > 1 && !/\(?\b\d+\)?|;|\n/.test(q.mark_scheme)) out.push("mark scheme does not say what each mark is for");
  }
  return [...new Set(out)];
}

function check() {
  const codes = new Map(packages().map((p) => [p.code, new Set(p.objectives.map((o) => o.objective_code))]));
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const code of subjects()) {
    const entries = load(code, problems);
    let longest = 0; let mcq = 0;
    for (const { q, file, index } of entries) {
      const at = `${code}/${file} #${index}`;
      if (!codes.get(code)?.has(q.objective_code)) problems.push(`${at}: no objective ${q.objective_code}`);
      for (const fault of faults(q)) problems.push(`${at} ${q.objective_code}: ${fault}`);
      const same = loose(q.prompt) + (q.kind === "MCQ" ? [...q.options].map(loose).sort().join("|") : q.kind === "Structured" ? q.parts.map((p) => loose(p.prompt)).join("|") : "");
      if (seen.has(same)) problems.push(`${at}: the same question as ${seen.get(same)}`);
      seen.set(same, at);
      if (q.kind === "MCQ") {
        mcq += 1;
        const right = q.options[LETTERS.indexOf(q.answer)]!.length;
        if (q.options.every((o, i) => i === LETTERS.indexOf(q.answer) || o.length < right * 0.8)) longest += 1;
      }
    }
    const kinds = entries.reduce<Record<string, number>>((all, { q }) => ({ ...all, [q.kind]: (all[q.kind] ?? 0) + 1 }), {});
    console.log(`${code}: ${entries.length} questions on ${new Set(entries.map((e) => e.q.objective_code)).size} objectives ${JSON.stringify(kinds)}; right answer clearly longest in ${mcq ? Math.round((longest / mcq) * 100) : 0}% (chance is 25%)`);
  }
  for (const problem of problems.slice(0, 80)) console.log("  " + problem);
  console.log(problems.length ? `${problems.length} problems` : "no problems");
  if (problems.length) process.exitCode = 1;
  return problems.length === 0;
}

/** Options in an order that depends only on the question, so keys spread evenly and re-runs agree. Numbers stay sorted as written. */
function ordered(q: Extract<Question, { kind: "MCQ" }>) {
  const right = q.options[LETTERS.indexOf(q.answer)]!;
  const numeric = q.options.every((o) => /^[$\s\\£-]*\d/.test(o));
  const options = numeric ? q.options : [...q.options].sort((a, b) =>
    createHash("md5").update(q.prompt + a).digest("hex").localeCompare(createHash("md5").update(q.prompt + b).digest("hex")));
  return options.map((value, i) => ({ letter: LETTERS[i]!, text: value, correct: value === right }));
}

function blind() {
  mkdirSync(path.join(WORK, "blind"), { recursive: true });
  for (const code of subjects()) {
    const files = new Map<string, Entry[]>();
    for (const entry of load(code, [])) files.set(entry.file, [...(files.get(entry.file) ?? []), entry]);
    for (const [file, entries] of files) {
      const name = `${code}-${file.replace(".json", "")}`;
      const mcqs = entries.filter((e) => e.q.kind === "MCQ").map((e) => `[${e.key}] ${e.q.prompt}\n${ordered(e.q as never).map((o) => `  ${o.letter}. ${o.text}`).join("\n")}`);
      const written = entries.filter((e) => e.q.kind !== "MCQ").map((e) => {
        const q = e.q as Exclude<Question, { kind: "MCQ" }>;
        const ask = q.kind === "Structured" ? q.parts.map((p) => `  (${p.label}) ${p.prompt} [${p.marks}]`).join("\n") : `  [${q.marks}]`;
        return `[${e.key}] ${q.objective_code} ${q.prompt}\n${ask}\n  ANSWER: ${q.model_answer}\n  MARKS: ${q.mark_scheme}`;
      });
      writeFileSync(path.join(WORK, "blind", `${name}.txt`), `# MULTIPLE CHOICE (no key given)\n\n${mcqs.join("\n\n")}\n\n# WRITTEN (check the answer and the marks)\n\n${written.join("\n\n")}\n`);
    }
    console.log(`${code}: ${files.size} papers`);
  }
}

function marks() {
  for (const code of subjects()) {
    let right = 0; let missing = 0;
    for (const { q, file, index, key } of load(code, [])) {
      const answers = path.join(WORK, "blind", `${code}-${file.replace(".json", "")}.answers.json`);
      if (!existsSync(answers)) { missing += 1; continue; }
      const solved = JSON.parse(readFileSync(answers, "utf8")) as { mcq: Record<string, string>; faults: Array<{ key: string; fault: string }> };
      const fault = solved.faults?.find((f) => f.key === key);
      if (fault) console.log(`${code}/${file} #${index} ${q.objective_code} FAULT ${fault.fault}`);
      if (q.kind !== "MCQ") continue;
      const letter = ordered(q).find((o) => o.correct)!.letter;
      if (!solved.mcq[key]) missing += 1;
      else if (solved.mcq[key] === letter) right += 1;
      else console.log(`${code}/${file} #${index} ${q.objective_code} KEY "${ordered(q).find((o) => o.correct)!.text}" SOLVER "${ordered(q).find((o) => o.letter === solved.mcq[key])?.text}" :: ${flat(q.prompt).slice(0, 200)}`);
    }
    console.log(`${code}: solver agreed on ${right}; ${missing} not solved yet`);
  }
}

async function database(): Promise<{ db: SupabaseClient; householdId: string }> {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await db.from("households").select("id");
  const householdId = arg("household") ?? (data?.length === 1 ? (data[0]!.id as string) : undefined);
  if (!householdId) throw new Error("Pass --household=<id>.");
  return { db, householdId };
}

async function every<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await read(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (((data ?? []) as T[]).length < 1000) return out;
  }
}

async function todo() {
  const size = Number(arg("size") ?? 110);
  const { db, householdId } = await database();
  const ids = new Map((await every<{ id: string; objective_code: string }>((a, b) => db.from("learning_objectives").select("id, objective_code").is("retired_at", null).order("id").range(a, b))).map((o) => [o.id, o.objective_code]));
  const bank = await every<{ objective_id: string; question_type: string; prompt_template: string }>((a, b) =>
    db.from("question_templates").select("objective_id, question_type, prompt_template").eq("household_id", householdId).order("id").range(a, b));
  const have = new Map<string, Array<{ mcq: boolean; prompt: string }>>();
  const add = (code: string, mcq: boolean, prompt: string) => have.set(code, [...(have.get(code) ?? []), { mcq, prompt: flat(prompt).slice(0, 110) }]);
  for (const row of bank) if (ids.has(row.objective_id)) add(ids.get(row.objective_id)!, row.question_type === "MCQ", row.prompt_template);
  for (const code of subjects()) for (const { q } of load(code, [])) add(q.objective_code, q.kind === "MCQ", q.prompt);
  // Notes bring their own checks, whether or not they are imported yet.
  const notes = new Set(readdirSync("lesson-notes").flatMap((code) => readdirSync(path.join("lesson-notes", code)).map((f) => f.replace(".json", ""))));
  const nextNotes = path.resolve("raw-library/_index/briefs");
  for (const file of existsSync(nextNotes) ? readdirSync(nextNotes).filter((f) => f.startsWith("next-")) : [])
    for (const item of JSON.parse(readFileSync(path.join(nextNotes, file), "utf8")) as Array<{ objective_code: string }>) notes.add(item.objective_code);

  mkdirSync(WORK, { recursive: true });
  for (const pack of packages()) {
    if (only && pack.code !== only) continue;
    // Few, broad skills objectives (languages) carry more questions each than a one-line fact does.
    const [mcqTarget, writtenTarget] = pack.objectives.length < 40 ? [4, 4] : [2, 1];
    const topics = new Map(pack.topics.flatMap((t) => [[t.topic_code, t.name], ...(t.subtopics ?? []).map((s) => [s.topic_code, `${t.name}: ${s.name}`])] as Array<[string, string]>));
    const items = pack.objectives.map((o) => {
      const existing = have.get(o.objective_code) ?? [];
      const noted = notes.has(o.objective_code);
      return {
        objective_code: o.objective_code, topic: topics.get(o.topic_code) ?? "", tier: o.tier, objective_text: o.objective_text,
        ...(o.command_word ? { command_word: o.command_word } : {}), ...(o.supplement_text ? { supplement_text: o.supplement_text } : {}),
        need: {
          mcq: noted ? 0 : Math.max(0, mcqTarget - existing.filter((q) => q.mcq).length),
          written: Math.max(0, writtenTarget + (noted ? 1 : 0) - existing.filter((q) => !q.mcq).length),
        },
        ...(existing.length ? { already_asked: existing.map((q) => q.prompt) } : {}),
      };
    }).filter((item) => item.need.mcq + item.need.written > 0);
    const batches: Array<typeof items> = [[]];
    let count = 0;
    for (const item of items) {
      if (count >= size) { batches.push([]); count = 0; }
      batches[batches.length - 1]!.push(item);
      count += item.need.mcq + item.need.written;
    }
    const start = existsSync(path.join(ROOT, pack.code)) ? readdirSync(path.join(ROOT, pack.code)).length : 0;
    const total = items.reduce((sum, item) => sum + item.need.mcq + item.need.written, 0);
    if (total) batches.forEach((batch, i) => writeFileSync(path.join(WORK, `${pack.code}-${String(start + i + 1).padStart(2, "0")}.json`), JSON.stringify(batch, null, 1)));
    console.log(`${pack.code}: ${items.length} of ${pack.objectives.length} objectives need ${total} questions -> ${total ? batches.length : 0} briefs`);
  }
}

async function load_() {
  if (!check()) throw new Error("Fix the problems above first; nothing was imported.");
  const dryRun = process.argv.includes("--dry-run");
  const { db, householdId } = await database();
  const objectives = await every<{ id: string; objective_code: string; tier: string | null }>((a, b) =>
    db.from("learning_objectives").select("id, objective_code, tier").is("retired_at", null).order("id").range(a, b));
  const byCode = new Map(objectives.map((o) => [o.objective_code, o]));
  for (const code of subjects()) {
    let skipped = 0;
    const rows = load(code, []).flatMap(({ q }): Array<Record<string, unknown>> => {
      const objective = byCode.get(q.objective_code);
      if (!objective) { skipped += 1; return []; }
      const common = {
        household_id: householdId, objective_id: objective.id, question_type: q.kind, difficulty: q.difficulty,
        tier: objective.tier === "Extended" ? "Extended" : "Both", prompt_template: q.prompt,
      };
      if (q.kind === "MCQ") {
        const options = ordered(q);
        return [{ ...common, options_schema: options, parts: [], max_marks: 1, model_answer: options.find((o) => o.correct)!.letter, mark_scheme_rubric: q.explanation }];
      }
      const parts = q.kind === "Structured" ? q.parts : [];
      return [{ ...common, options_schema: null, parts, max_marks: q.kind === "Structured" ? q.parts.reduce((sum, p) => sum + p.marks, 0) : q.marks, model_answer: q.model_answer, mark_scheme_rubric: q.mark_scheme }];
    });
    if (dryRun) { console.log(`${code}: ${rows.length} ready, ${skipped} without a live objective`); continue; }
    let added = 0;
    for (let i = 0; i < rows.length; i += 300) {
      // The bank's own duplicate rule decides; a question already there is left as it is.
      const { data, error } = await db.from("question_templates").upsert(rows.slice(i, i + 300), { onConflict: "household_id,content_key", ignoreDuplicates: true }).select("id");
      if (error) throw new Error(`${code}: ${error.message}`);
      added += data?.length ?? 0;
    }
    console.log(`${code}: ${added} added, ${rows.length - added} already in the bank, ${skipped} without a live objective`);
  }
}

const commands: Record<string, () => unknown> = { todo, check, blind, marks, import: load_ };
const run = commands[process.argv[2] ?? ""];
if (!run) { console.error("Use: todo, check, blind, marks or import."); process.exit(1); }
Promise.resolve(run()).catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
