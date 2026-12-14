#!/usr/bin/env node
/**
 * Stage B step 4b: upload rendered page images to the private `library` bucket and flag the passages that have them.
 *
 *   OPENIGCSE_TARGET=production pnpm library:pages
 *
 * Images come from raw-library/_index/pages/<sha16>/<page>.webp (scripts/library-pages.py) and land at
 * library/<household_id>/<sha16>/<page>.webp. Images already in the bucket are skipped. Afterwards every passage whose
 * pages all have an image gets has_page_images = true.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/env";

const PAGES = path.resolve("raw-library/_index/pages");

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: households } = await db.from("households").select("id");
  const householdId = process.argv.find((a) => a.startsWith("--household="))?.slice(12) ??
    (households?.length === 1 ? households[0]!.id : undefined);
  if (!householdId) throw new Error("Pass --household=<id>.");

  const local = new Map<string, Set<number>>();
  for (const book of readdirSync(PAGES)) {
    local.set(book, new Set(readdirSync(path.join(PAGES, book)).map((f) => Number(f.replace(".webp", "")))));
  }

  const jobs: Array<{ book: string; page: number }> = [];
  for (const [book, pages] of local) {
    const { data: existing } = await db.storage.from("library").list(`${householdId}/${book}`, { limit: 2000 });
    const have = new Set((existing ?? []).map((o) => o.name));
    for (const page of pages) if (!have.has(`${page}.webp`)) jobs.push({ book, page });
  }
  console.log(`${jobs.length} images to upload across ${local.size} books`);

  let done = 0;
  let failed = 0;
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const body = readFileSync(path.join(PAGES, job.book, `${job.page}.webp`));
      const { error } = await db.storage
        .from("library")
        .upload(`${householdId}/${job.book}/${job.page}.webp`, body, { contentType: "image/webp", upsert: true });
      if (error) {
        failed += 1;
        if (failed <= 3) console.warn(`  ${job.book}/${job.page}: ${error.message}`);
      } else if (++done % 500 === 0) console.log(`  ${done} uploaded`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`uploaded ${done}, failed ${failed}`);

  // Flag passages whose every page has an image.
  let flagged = 0;
  for (let from = 0; ; from += 1000) {
    const { data: rows, error } = await db
      .from("objective_passages")
      .select("id, book_sha256, page_start, page_end, has_page_images")
      .eq("household_id", householdId)
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    if (!rows?.length) break;
    const ids = rows
      .filter((r) => {
        const pages = local.get((r.book_sha256 as string).slice(0, 16));
        if (!pages || r.has_page_images) return false;
        for (let n = r.page_start as number; n <= (r.page_end as number); n += 1) if (!pages.has(n)) return false;
        return true;
      })
      .map((r) => r.id as string);
    for (let i = 0; i < ids.length; i += 200) {
      await db.from("objective_passages").update({ has_page_images: true }).in("id", ids.slice(i, i + 200));
    }
    flagged += ids.length;
  }
  console.log(`flagged ${flagged} passages as having page images`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
