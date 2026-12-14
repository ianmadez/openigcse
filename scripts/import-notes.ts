#!/usr/bin/env node
/**
 * Import teaching notes written in sessions: lesson-notes/<code>/<objective code>.json -> lesson_notes, and each note's
 * check questions -> question_templates as MCQ checkpoints (key stored server-side, marked by answer_checkpoint()).
 *
 *   pnpm notes:import --subject=0610 [--dry-run]
 *   OPENIGCSE_TARGET=production pnpm notes:import --subject=0610
 *
 * Every file is validated against src/lib/lesson-notes/schema.ts first; one bad file stops the run. Re-importing a
 * changed note updates it and returns it to draft; an unchanged note (same input hash) is left alone, approval kept.
 * Check questions are matched by prompt, so re-runs never duplicate them.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { lessonNote, type LessonNote } from "../src/lib/lesson-notes/schema";
import { loadEnv } from "./lib/env";

const LETTERS = ["A", "B", "C", "D"] as const;

async function main() {
  const code = process.argv.find((a) => a.startsWith("--subject="))?.slice(10);
  if (!code) throw new Error("Pass --subject=<code>.");
  const dryRun = process.argv.includes("--dry-run");
  loadEnv();

  const dir = path.resolve("lesson-notes", code);
  if (!existsSync(dir)) throw new Error(`No notes folder ${dir}.`);
  const notes: Array<{ note: LessonNote; hash: string }> = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const raw = readFileSync(path.join(dir, file), "utf8");
    const parsed = lessonNote.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new Error(`${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    notes.push({ note: parsed.data, hash: createHash("sha256").update(raw).digest("hex").slice(0, 32) });
  }
  console.log(`${code}: ${notes.length} notes valid, ${notes.reduce((n, x) => n + x.note.checks.length, 0)} check questions`);
  if (dryRun) return;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: households } = await db.from("households").select("id");
  const householdId = process.argv.find((a) => a.startsWith("--household="))?.slice(12) ??
    (households?.length === 1 ? households[0]!.id : undefined);
  if (!householdId) throw new Error("Pass --household=<id>.");

  const { data: objectives, error } = await db
    .from("learning_objectives")
    .select("id, objective_code")
    .in("objective_code", notes.map((n) => n.note.objective_code))
    .is("retired_at", null);
  if (error) throw new Error(error.message);
  const ids = new Map((objectives ?? []).map((o) => [o.objective_code as string, o.id as string]));

  let written = 0;
  let unchanged = 0;
  let questions = 0;
  for (const { note, hash } of notes) {
    const objectiveId = ids.get(note.objective_code);
    if (!objectiveId) {
      console.warn(`  skip ${note.objective_code}: not in the database`);
      continue;
    }
    const { data: existing } = await db
      .from("lesson_notes")
      .select("id, input_hash")
      .eq("household_id", householdId)
      .eq("objective_id", objectiveId)
      .maybeSingle();
    if (existing?.input_hash === hash) {
      unchanged += 1;
    } else {
      const { error: noteError } = await db.from("lesson_notes").upsert(
        {
          household_id: householdId,
          objective_id: objectiveId,
          summary: note.summary,
          blocks: note.blocks,
          sources: note.sources,
          status: "draft",
          approved_by: null,
          approved_at: null,
          input_hash: hash,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "household_id,objective_id" },
      );
      if (noteError) throw new Error(`${note.objective_code}: ${noteError.message}`);
      written += 1;
    }

    const { data: bank } = await db
      .from("question_templates")
      .select("prompt_template")
      .eq("household_id", householdId)
      .eq("objective_id", objectiveId)
      .eq("question_type", "MCQ");
    const have = new Set((bank ?? []).map((q) => q.prompt_template as string));
    const fresh = note.checks.filter((c) => !have.has(c.prompt));
    if (fresh.length) {
      const { error: qError } = await db.from("question_templates").insert(
        fresh.map((c) => ({
          household_id: householdId,
          objective_id: objectiveId,
          question_type: "MCQ",
          prompt_template: c.prompt,
          options_schema: c.options.map((text, i) => ({ letter: LETTERS[i], text, correct: LETTERS[i] === c.answer })),
          mark_scheme_rubric: c.explanation,
          model_answer: c.explanation,
          max_marks: 1,
          difficulty: "Standard",
        })),
      );
      if (qError) throw new Error(`${note.objective_code} questions: ${qError.message}`);
      questions += fresh.length;
    }
  }
  console.log(`  notes written ${written}, unchanged ${unchanged}; check questions added ${questions}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
