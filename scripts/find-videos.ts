#!/usr/bin/env node
/**
 * Teaching plan: one YouTube video per objective, from trusted IGCSE channels only.
 *
 *   pnpm videos:find --subject=0610 [--limit=20] [--dry-run]
 *
 * Searches YouTube's public results page per objective (no API key), keeps the first result from a trusted channel
 * for that subject that is under 25 minutes, confirms it can be embedded through YouTube oEmbed, and appends it to
 * curriculum-packages/<package>/resources.json (existing entries are kept; objectives that already have a video are
 * skipped). Upload with `pnpm videos:upload --subject=<code>`. One request a second, so a subject takes minutes.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Exam-focused teaching channels only (entertainment and extension channels removed 2026-12-14).
const TRUSTED: Record<string, string[]> = {
  sciences: ["Cognito", "FuseSchool - Global Education", "Freesciencelessons", "Primrose Kitten", "Save My Exams",
    "Khan Academy", "Science with Hazel", "Malmesbury Education", "MaChemGuy", "Physics Online", "Amoeba Sisters",
    "Tyler DeWitt", "IGCSE Study Buddy", "Mr Exham Biology", "Ian Collings", "Bozeman Science", "CrashCourse",
    "The Organic Chemistry Tutor", "Allery Chemistry", "Snap Revise", "SnapRevise"],
  maths: ["Corbettmaths", "Maths Genie", "ExamSolutions", "Khan Academy", "Save My Exams", "HEGARTYMATHS", "Cognito",
    "1stClassMaths", "JustMaths", "Mr Barton Maths", "The Organic Chemistry Tutor", "IGCSE Study Buddy"],
  cs: ["Craig'n'Dave", "Computer Science Lessons", "CS Academy", "Cognito", "Save My Exams", "Khan Academy",
    "CrashCourse", "IGCSE Study Buddy", "Neso Academy"],
  economics: ["EconplusDal", "tutor2u", "Khan Academy", "Jacob Clifford", "CrashCourse", "Save My Exams",
    "IGCSE Study Buddy", "Marginal Revolution University"],
  geography: ["Time for Geography", "Mr Sinn", "Cognito", "Internet Geography", "Save My Exams", "Geography Hub",
    "BBC Teach", "IGCSE Study Buddy", "Geography Focus"],
  history: ["Mr Allsop History", "Simple History", "Save My Exams", "CrashCourse", "BBC Teach", "Imperial War Museums",
    "IGCSE Study Buddy", "History Teacher"],
  english: ["Mr Bruff", "Mr Salles Teaches English", "Save My Exams", "First Rate Tutors", "Stacey Reay",
    "IGCSE Study Buddy", "Ms Englishteacher"],
  spanish: ["Butterfly Spanish", "SpanishPod101", "Spanish with Paul", "Why Not Spanish?", "Save My Exams",
    "Señor Jordan", "Dreaming Spanish", "Spanish Playground"],
};
/** A video must have at least this many views: popular enough that learners have found it useful. */
const MIN_VIEWS = 20_000;
const GROUP: Record<string, keyof typeof TRUSTED> = {
  "0610": "sciences", "0620": "sciences", "0625": "sciences", "0580": "maths", "0478": "cs", "0455": "economics",
  "0460": "geography", "0470": "history", "0500": "english", "0530": "spanish",
};
const SUBJECT: Record<string, string> = {
  "0610": "biology", "0620": "chemistry", "0625": "physics", "0580": "maths", "0478": "computer science",
  "0455": "economics", "0460": "geography", "0470": "history", "0500": "english language", "0530": "spanish",
};
const STOP = new Set(("a an and are as at be by can for from how in into is it its of on or that the their this to " +
  "using use used what when where which why with within including include e.g eg i.e ie etc such other different " +
  "between both each understand describe explain state define identify name outline suggest compare calculate " +
  "determine evaluate discuss analyse interpret give investigate demonstrate recall know show").split(" "));

type Video = { id: string; title: string; channel: string; seconds: number; views: number };

function arg(name: string) {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function seconds(length: string | undefined) {
  if (!length) return Number.POSITIVE_INFINITY;
  return length.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

function collect(node: unknown, out: Video[]) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
    return;
  }
  const record = node as Record<string, unknown>;
  const renderer = record.videoRenderer as Record<string, any> | undefined;
  if (renderer?.videoId) {
    out.push({
      id: renderer.videoId,
      title: renderer.title?.runs?.map((r: { text: string }) => r.text).join("") ?? "",
      channel: renderer.ownerText?.runs?.[0]?.text ?? "",
      seconds: seconds(renderer.lengthText?.simpleText),
      views: Number(String(renderer.viewCountText?.simpleText ?? "0").replace(/[^0-9]/g, "")) || 0,
    });
    return;
  }
  for (const value of Object.values(record)) collect(value, out);
}

async function search(query: string): Promise<Video[]> {
  const response = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=GB`, {
    headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
      "accept-language": "en-GB,en;q=0.9" },
  });
  if (!response.ok) throw new Error(`search ${response.status}`);
  const html = await response.text();
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!match) return [];
  const videos: Video[] = [];
  collect(JSON.parse(match[1]!), videos);
  return videos;
}

async function embeddable(id: string) {
  const response = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`);
  return response.ok;
}

function queryFor(code: string, objective: { objective_text: string }, topic: string) {
  const words = objective.objective_text
    .replace(/\([a-z]+\)|\([ivx]+\)/gi, " ")
    .split(/[^A-Za-z0-9'-]+/)
    .filter((w) => w.length > 2 && !STOP.has(w.toLowerCase()))
    .slice(0, 8);
  const context = words.length < 3 ? topic : "";
  return `IGCSE ${SUBJECT[code]} ${words.join(" ")} ${context}`.replace(/\s+/g, " ").trim();
}

async function main() {
  const code = arg("subject");
  if (!code || !GROUP[code]) throw new Error("Pass --subject=<code> for one of the learner's subjects.");
  const limit = Number(arg("limit") ?? Infinity);
  const dryRun = process.argv.includes("--dry-run");
  // --recheck: search every objective again; keep the current pick if it still qualifies, otherwise replace it, and
  // drop picks from channels no longer trusted when nothing qualifies.
  const recheck = process.argv.includes("--recheck");
  const trusted = TRUSTED[GROUP[code]!]!.map((c) => c.toLowerCase());

  const folder = readdirSync("curriculum-packages").find((name) => name.startsWith(`${code}-`));
  if (!folder) throw new Error(`No package for ${code}.`);
  const dir = path.join("curriculum-packages", folder);
  const objectives = JSON.parse(readFileSync(path.join(dir, "objectives.json"), "utf8")) as Array<{
    objective_code: string; objective_text: string; topic_code: string }>;
  const topics = new Map<string, string>();
  const walk = (nodes: Array<{ topic_code: string; name: string; subtopics?: unknown[] }>) => {
    for (const n of nodes) { topics.set(n.topic_code, n.name); walk((n.subtopics ?? []) as typeof nodes); }
  };
  walk(JSON.parse(readFileSync(path.join(dir, "topics.json"), "utf8")));

  const resourcesPath = path.join(dir, "resources.json");
  const resources = JSON.parse(readFileSync(resourcesPath, "utf8")) as Array<Record<string, unknown>>;
  const current = new Map(resources.filter((r) => r.resource_type === "YouTubeVideo").map((r) => [r.objective_code as string, r]));
  const covered = new Set(recheck ? [] : current.keys());
  let replaced = 0;
  let dropped = 0;
  const used = new Set(resources.map((r) => r.youtube_video_id));

  let found = 0;
  let searched = 0;
  for (const objective of objectives) {
    if (covered.has(objective.objective_code) || searched >= limit) continue;
    searched += 1;
    const query = queryFor(code, objective, topics.get(objective.topic_code) ?? "");
    let pick: Video | undefined;
    try {
      const results = await search(query);
      // Prefer a video not already used for another objective; fall back to a repeat only if nothing else fits.
      const ok = results.filter(
        (v) => trusted.includes(v.channel.toLowerCase()) && v.seconds <= 25 * 60 && v.views >= MIN_VIEWS,
      );
      const existing = current.get(objective.objective_code);
      if (recheck && existing && ok.some((v) => v.id === existing.youtube_video_id)) {
        console.log(`= ${objective.objective_code} keeps ${existing.provider}`);
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      for (const video of [...ok.filter((v) => !used.has(v.id)), ...ok.filter((v) => used.has(v.id))]) {
        if (await embeddable(video.id)) { pick = video; break; }
      }
    } catch (error) {
      console.warn(`  ${objective.objective_code}: ${(error as Error).message}`);
    }
    const existing = current.get(objective.objective_code);
    if (recheck && existing) {
      const stillTrusted = trusted.includes(String(existing.provider ?? "").toLowerCase());
      if (pick || !stillTrusted) {
        resources.splice(resources.indexOf(existing), 1);
        if (pick) replaced += 1;
        else dropped += 1;
      } else {
        console.log(`= ${objective.objective_code} keeps ${existing.provider} (no better match found)`);
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
    }
    if (pick) {
      found += 1;
      used.add(pick.id);
      resources.push({
        objective_code: objective.objective_code,
        title: pick.title,
        resource_type: "YouTubeVideo",
        provider: pick.channel,
        external_url: `https://www.youtube.com/watch?v=${pick.id}`,
        youtube_video_id: pick.id,
        start_timestamp_seconds: 0,
        end_timestamp_seconds: null,
        is_sandboxed: true,
        citation_reference: `YouTube search "${query}" on ${new Date().toISOString().slice(0, 10)}; trusted channel ${pick.channel}, ${pick.views.toLocaleString("en-GB")} views`,
      });
    }
    console.log(`${pick ? "+" : "-"} ${objective.objective_code} ${pick ? `${pick.channel}: ${pick.title.slice(0, 60)}` : "(no trusted video)"}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.log(`${code}: ${found} videos for ${searched} objectives searched${recheck ? `; ${replaced} replaced, ${dropped} dropped` : ""}`);
  if (!dryRun) writeFileSync(resourcesPath, `${JSON.stringify(resources, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
