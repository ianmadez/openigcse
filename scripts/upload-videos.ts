#!/usr/bin/env node
/**
 * Upload the YouTube resources in a package's resources.json without re-importing the whole package.
 *
 *   OPENIGCSE_TARGET=production pnpm videos:upload --subject=0610 [--dry-run]
 *
 * Same writes as the package importer: one `resources` row per objective and URL (upsert on
 * learning_objective_id + external_url) and one `activities` row linking it (upsert on objective_id + title).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { loadEnv } from "./lib/env";

type Resource = {
  objective_code: string;
  title: string;
  resource_type: string;
  provider?: string;
  external_url: string;
  youtube_video_id?: string;
  start_timestamp_seconds?: number;
  end_timestamp_seconds?: number | null;
  is_sandboxed?: boolean;
  citation_reference?: string;
};

async function main() {
  const code = process.argv.find((a) => a.startsWith("--subject="))?.slice(10);
  if (!code) throw new Error("Pass --subject=<code>.");
  const dryRun = process.argv.includes("--dry-run");
  loadEnv();

  const folder = readdirSync("curriculum-packages").find((name) => name.startsWith(`${code}-`));
  if (!folder) throw new Error(`No package for ${code}.`);
  const resources = (JSON.parse(readFileSync(path.join("curriculum-packages", folder, "resources.json"), "utf8")) as Resource[])
    .filter((r) => r.resource_type === "YouTubeVideo");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and service role key are not set.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const codes = [...new Set(resources.map((r) => r.objective_code))];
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

  const rows = resources.filter((r) => ids.has(r.objective_code));
  console.log(`${code}: ${rows.length} videos for ${ids.size} objectives (${resources.length - rows.length} skipped: objective not in the database)`);
  if (dryRun) return;

  let done = 0;
  for (const r of rows) {
    const objectiveId = ids.get(r.objective_code)!;
    const { data: resource, error } = await db
      .from("resources")
      .upsert(
        {
          learning_objective_id: objectiveId,
          title: r.title,
          resource_type: "YouTubeVideo",
          external_url: r.external_url,
          youtube_video_id: r.youtube_video_id,
          start_timestamp_seconds: r.start_timestamp_seconds ?? 0,
          end_timestamp_seconds: r.end_timestamp_seconds ?? null,
          is_sandboxed: r.is_sandboxed ?? true,
          provider: r.provider,
          citation: r.citation_reference,
        },
        { onConflict: "learning_objective_id,external_url" },
      )
      .select("id")
      .single();
    if (error || !resource) throw new Error(`${r.objective_code}: ${error?.message}`);
    const { error: activityError } = await db.from("activities").upsert(
      {
        objective_id: objectiveId,
        resource_id: resource.id,
        activity_type: "Video",
        title: r.title,
        instructions: null,
        estimated_minutes: 15,
        difficulty: "Standard",
        sequence: 0,
      },
      { onConflict: "objective_id,title" },
    );
    if (activityError) throw new Error(`${r.objective_code}: ${activityError.message}`);
    done += 1;
  }
  console.log(`  uploaded ${done}`);

  // Videos dropped or replaced in resources.json come out of the database too (with their activities).
  const keep = new Set(rows.map((r) => `${ids.get(r.objective_code)}|${r.external_url}`));
  const objectiveIds = [...ids.values()];
  let removed = 0;
  for (let i = 0; i < objectiveIds.length; i += 200) {
    const { data: live } = await db
      .from("resources")
      .select("id, learning_objective_id, external_url")
      .eq("resource_type", "YouTubeVideo")
      .in("learning_objective_id", objectiveIds.slice(i, i + 200));
    const stale = (live ?? []).filter((r) => !keep.has(`${r.learning_objective_id}|${r.external_url}`)).map((r) => r.id as string);
    if (stale.length) {
      await db.from("activities").delete().in("resource_id", stale);
      const { error } = await db.from("resources").delete().in("id", stale);
      if (error) throw new Error(error.message);
      removed += stale.length;
    }
  }
  if (removed) console.log(`  removed ${removed} replaced or dropped videos`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
