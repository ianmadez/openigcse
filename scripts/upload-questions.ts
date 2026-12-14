#!/usr/bin/env node
/**
 * Feature 3: upload split past-paper questions (scripts/split-questions.py) for one subject.
 *
 *   OPENIGCSE_TARGET=production pnpm questions:upload --subject=0580 [--dry-run]
 *
 * Images go to the private `library` bucket at <household>/q/<question id>-<n>.webp (existing ones skipped); one
 * exam_questions row per question and linked objective, upserted, so re-runs are safe. A parent's hidden flag is kept.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/env";

type Question = {
  id: string;
  book: string;
  number: number | null;
  ref: string | null;
  marks: number | null;
  text: string;
  images: string[];
  objectives: string[];
};

async function main() {
  const code = process.argv.find((a) => a.startsWith("--subject="))?.slice(10);
  if (!code) throw new Error("Pass --subject=<code>.");
  const dryRun = process.argv.includes("--dry-run");
  loadEnv();

  const dir = path.resolve("raw-library/_index/questions");
  const { questions } = JSON.parse(readFileSync(path.join(dir, `${code}.json`), "utf8")) as { questions: Question[] };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: households } = await db.from("households").select("id");
  const householdId = households?.length === 1 ? households[0]!.id : undefined;
  if (!householdId) throw new Error("Expected exactly one household.");

  const codes = [...new Set(questions.flatMap((q) => q.objectives))];
  const ids = new Map<string, string>();
  for (let i = 0; i < codes.length; i += 200) {
    const { data } = await db.from("learning_objectives").select("id, objective_code").in("objective_code", codes.slice(i, i + 200)).is("retired_at", null);
    for (const row of data ?? []) ids.set(row.objective_code as string, row.id as string);
  }

  const rows: Array<Record<string, unknown>> = [];
  const rankByObjective = new Map<string, number>();
  for (const q of questions) {
    for (const objectiveCode of q.objectives) {
      const objectiveId = ids.get(objectiveCode);
      if (!objectiveId) continue;
      const rank = rankByObjective.get(objectiveId) ?? 0;
      rankByObjective.set(objectiveId, rank + 1);
      rows.push({
        household_id: householdId,
        objective_id: objectiveId,
        question_key: q.id,
        source_title: q.book,
        paper_ref: q.ref,
        question_number: q.number,
        marks: q.marks,
        image_paths: q.images.map((name) => `${householdId}/q/${name}`),
        question_text: q.text.slice(0, 4000),
        rank,
      });
    }
  }
  console.log(`${code}: ${questions.length} questions -> ${rows.length} links across ${rankByObjective.size} objectives`);
  if (dryRun) return;

  const { data: existing } = await db.storage.from("library").list(`${householdId}/q`, { limit: 10000 });
  const have = new Set((existing ?? []).map((o) => o.name));
  const files = readdirSync(path.join(dir, code)).filter((f) => !have.has(f));
  let uploaded = 0;
  const worker = async () => {
    for (let f = files.shift(); f; f = files.shift()) {
      const { error } = await db.storage
        .from("library")
        .upload(`${householdId}/q/${f}`, readFileSync(path.join(dir, code, f)), { contentType: "image/webp", upsert: true });
      if (error) console.warn(`  ${f}: ${error.message}`);
      else uploaded += 1;
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db
      .from("exam_questions")
      .upsert(rows.slice(i, i + 200), { onConflict: "household_id,objective_id,question_key", ignoreDuplicates: false });
    if (error) throw new Error(error.message);
  }
  console.log(`  images uploaded ${uploaded}; question links saved ${rows.length}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
