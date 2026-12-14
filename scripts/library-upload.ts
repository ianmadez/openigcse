#!/usr/bin/env node
/**
 * Stage B step 3: upload matched passages for one subject into objective_passages.
 *
 *   pnpm library:upload --subject=0478 --dry-run
 *   pnpm library:upload --subject=0478                        # local Docker staging (.env.local)
 *   OPENIGCSE_TARGET=production pnpm library:upload --subject=0478
 *
 * Reads raw-library/_index/matches/<code>.json (from scripts/library-match.py). Uploads every passage whose status is
 * not "rejected", keeping each row's status (suggested or confirmed). Re-running updates text and rank but never
 * overwrites a parent's pinned or hidden choice. Uses the service role, like the package importer.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/env";

type Passage = {
  sha256: string;
  book: string;
  category: string;
  kind: "read" | "practice";
  main: boolean;
  page_start: number;
  page_end: number;
  heading: string | null;
  score: number;
  text: string;
  status: "suggested" | "confirmed" | "rejected";
};
type MatchFile = { code: string; objectives: Array<{ objective_code: string; passages: Passage[] }> };

function arg(name: string) {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

async function main() {
  const code = arg("subject");
  if (!code) throw new Error("Pass --subject=<code>.");
  const dryRun = process.argv.includes("--dry-run");
  loadEnv();

  const file = path.resolve("raw-library/_index/matches", `${code}.json`);
  const matches = JSON.parse(readFileSync(file, "utf8")) as MatchFile;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: households, error: hhError } = await db.from("households").select("id, name");
  if (hhError) throw new Error(hhError.message);
  const householdId = arg("household") ?? (households?.length === 1 ? households[0]!.id : undefined);
  if (!householdId) throw new Error(`Pass --household=<id>; found ${households?.length ?? 0} households.`);

  const codes = matches.objectives.map((o) => o.objective_code);
  const ids = new Map<string, string>();
  for (let i = 0; i < codes.length; i += 200) {
    const { data, error } = await db
      .from("learning_objectives")
      .select("id, objective_code")
      .in("objective_code", codes.slice(i, i + 200))
      .is("retired_at", null);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) ids.set(row.objective_code as string, row.id as string);
  }

  const { data: kept } = await db
    .from("objective_passages")
    .select("objective_id, kind, book_sha256, page_start")
    .eq("household_id", householdId)
    .in("status", ["pinned", "hidden"]);
  const parentChoice = new Set((kept ?? []).map((r) => `${r.objective_id}|${r.kind}|${r.book_sha256}|${r.page_start}`));

  // --open-only: only openly licensed books (for staging screenshots that end up in the public repo).
  const openOnly = process.argv.includes("--open-only");
  const openShas = new Set(
    openOnly
      ? (JSON.parse(readFileSync(path.resolve("raw-library/manifest.json"), "utf8")) as { files: Array<{ sha256: string; open_licence?: boolean }> }).files
          .filter((f) => f.open_licence)
          .map((f) => f.sha256)
      : [],
  );

  const rows: Array<Record<string, unknown>> = [];
  const missing: string[] = [];
  for (const objective of matches.objectives) {
    const objectiveId = ids.get(objective.objective_code);
    if (!objectiveId) {
      missing.push(objective.objective_code);
      continue;
    }
    const rankByKind = { read: 0, practice: 0 };
    objective.passages
      .filter((p) => p.status !== "rejected" && (!openOnly || openShas.has(p.sha256)))
      .forEach((p) => {
        const kind = p.kind ?? "read";
        const rank = rankByKind[kind]++;
        if (parentChoice.has(`${objectiveId}|${kind}|${p.sha256}|${p.page_start}`)) return;
        rows.push({
          household_id: householdId,
          objective_id: objectiveId,
          book_sha256: p.sha256,
          book_title: p.book,
          book_category: p.category,
          kind,
          is_main_book: p.main,
          page_start: p.page_start,
          page_end: p.page_end,
          heading: p.heading,
          excerpt: p.text,
          rank,
          score: p.score,
          status: p.status === "confirmed" ? "confirmed" : "suggested",
          updated_at: new Date().toISOString(),
        });
      });
  }

  console.log(`${code}: ${rows.length} passages for ${ids.size} objectives; ${missing.length} objectives not in the database`);
  if (missing.length) console.log(`  missing (import the package first?): ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? " ..." : ""}`);
  if (dryRun || rows.length === 0) return;

  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db
      .from("objective_passages")
      .upsert(rows.slice(i, i + 200), { onConflict: "household_id,objective_id,kind,book_sha256,page_start" });
    if (error) throw new Error(error.message);
  }
  console.log("  uploaded");

  // Passages now rejected come out of the database, unless a parent pinned them.
  let removed = 0;
  for (const objective of matches.objectives) {
    const objectiveId = ids.get(objective.objective_code);
    if (!objectiveId) continue;
    for (const p of objective.passages.filter((x) => x.status === "rejected")) {
      const { count } = await db
        .from("objective_passages")
        .delete({ count: "exact" })
        .eq("household_id", householdId)
        .eq("objective_id", objectiveId)
        .eq("kind", p.kind ?? "read")
        .eq("book_sha256", p.sha256)
        .eq("page_start", p.page_start)
        .neq("status", "pinned");
      removed += count ?? 0;
    }
  }
  if (removed) console.log(`  removed ${removed} rejected passages`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
