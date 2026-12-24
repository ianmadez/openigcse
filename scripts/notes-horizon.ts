#!/usr/bin/env node
/**
 * How far ahead the lesson notes reach, worked out from the learner's own timetable and progress.
 *
 *   OPENIGCSE_TARGET=production pnpm notes:horizon                 rewrites docs/lesson-notes-status.md
 *   OPENIGCSE_TARGET=production pnpm notes:horizon --brief=2       also writes briefs for the lessons in the two weeks
 *                                                                  after each subject's notes run out
 *
 * Each timetabled period takes the subject's next lesson not yet done, so the dates move when lessons are missed or
 * done early. Holidays and gaps between terms are skipped. Read-only on the database.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { buildCourse, type CourseLesson } from "../src/lib/planning/course";
import { loadEnv } from "./lib/env";

const BRIEFS = path.resolve("raw-library/_index/briefs");
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const nice = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

async function main() {
  loadEnv();
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const read = async <T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as T[];
  };

  const terms = await read<{ id: string; household_id: string; name: string; start_date: string; end_date: string; status: string; study_days: string[] }>(
    db.from("academic_terms").select("id, household_id, name, start_date, end_date, status, study_days").order("start_date"));
  const term = terms.find((t) => t.status === "active");
  if (!term) throw new Error("No term is running.");
  const [household] = await read<{ timezone: string | null }>(db.from("households").select("timezone").eq("id", term.household_id));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: household?.timezone ?? "UTC" }).format(new Date());

  const enrolments = await read<{ student_id: string; entry_routes: { syllabus_versions: { id: string; subjects: { id: string; subject_code: string; subject_name: string } } } }>(
    db.from("learner_term_enrollments").select("student_id, entry_routes(syllabus_versions(id, subjects(id, subject_code, subject_name)))").eq("academic_term_id", term.id));
  const learner = enrolments[0]!.student_id;
  const slots = await read<{ academic_term_id: string; day_of_week: number; subject_id: string | null }>(
    db.from("timetable_slots").select("academic_term_id, day_of_week, subject_id").eq("household_id", term.household_id).eq("slot_type", "subject").order("start_time"));
  const off = new Set((await read<{ override_date: string }>(
    db.from("timetable_overrides").select("override_date").eq("household_id", term.household_id).in("override_type", ["holiday", "sick_day"]))).map((o) => o.override_date));
  const events = await read<{ objective_id: string | null; created_at: string }>(db.from("learning_events").select("objective_id, created_at").eq("student_id", learner).not("objective_id", "is", null).limit(1000));
  const done = new Map(events.map((e) => [e.objective_id!, { covered: true, mastery: 0 }]));
  const notesLive = new Map((await read<{ objective_id: string; status: string }>(db.from("lesson_notes").select("objective_id, status").eq("household_id", term.household_id).limit(1000))).map((n) => [n.objective_id, n.status]));

  // Every timetabled period from today on. A later term with no timetable yet is taken to run like this one.
  const periods: Array<{ date: string; subjectId: string }> = [];
  for (const t of terms.filter((t) => t.end_date >= today)) {
    const own = slots.filter((s) => s.academic_term_id === t.id);
    const week = own.length ? own : slots.filter((s) => s.academic_term_id === term.id);
    for (let date = t.start_date > today ? t.start_date : today; date <= t.end_date; date = addDays(date, 1)) {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      if (off.has(date) || !t.study_days.includes(DAYS[weekday]!)) continue;
      for (const slot of week) if (slot.subject_id && slot.day_of_week === (weekday || 7)) periods.push({ date, subjectId: slot.subject_id });
    }
  }
  const planned = new Set((await read<{ subject_id: string | null }>(db.from("day_plan_items").select("subject_id").eq("student_id", learner).eq("plan_date", today).eq("status", "done"))).map((p) => p.subject_id));

  const weeks = Number(arg("brief") ?? 0);
  const rows: string[] = [];
  const detail: string[] = [];
  let soonest: string | null = null;
  for (const { entry_routes: { syllabus_versions: version } } of enrolments.sort((a, b) => a.entry_routes.syllabus_versions.subjects.subject_code.localeCompare(b.entry_routes.syllabus_versions.subjects.subject_code))) {
    const { id: subjectId, subject_code: code, subject_name: name } = version.subjects;
    const topics = await read<{ id: string; parent_topic_id: string | null; topic_code: string; name: string; sequence: number }>(
      db.from("topics").select("id, parent_topic_id, topic_code, name, sequence").eq("syllabus_version_id", version.id).is("retired_at", null).order("sequence"));
    const objectives = await read<{ id: string; topic_id: string; objective_code: string; official_description: string; tier: string | null; command_words: string[] | null }>(
      db.from("learning_objectives").select("id, topic_id, objective_code, official_description, tier, command_words, topics!inner(syllabus_version_id)").eq("topics.syllabus_version_id", version.id).is("retired_at", null).order("sequence"));
    const byId = new Map(topics.map((t) => [t.id, t]));
    const course = buildCourse({
      topics: topics.filter((t) => !t.parent_topic_id).map((t) => ({ code: t.topic_code, name: t.name, sequence: t.sequence, subtopics: topics.filter((s) => s.parent_topic_id === t.id).map((s) => ({ code: s.topic_code, name: s.name })) })),
      objectives: objectives.filter((o) => byId.has(o.topic_id)).map((o) => ({ id: o.id, code: o.objective_code, text: o.official_description, tier: o.tier ?? "", commandWords: o.command_words ?? [], topicCode: byId.get(o.topic_id)!.topic_code, topicName: byId.get(o.topic_id)!.name })),
      progress: done,
    });
    const written = (lesson: CourseLesson) => notesLive.has(lesson.objectiveId);
    const left = course.lessons.filter((lesson) => !done.has(lesson.objectiveId));
    const dates = periods.filter((p) => p.subjectId === subjectId && !(p.date === today && planned.has(subjectId))).map((p) => p.date);
    const dated = left.map((lesson, i) => ({ lesson, date: dates[i] ?? null }));
    const gap = dated.findIndex(({ lesson }) => !written(lesson));
    const last = gap > 0 ? dated[gap - 1]! : null;
    const next = gap >= 0 ? dated[gap]! : null;
    if (next?.date && (!soonest || next.date < soonest)) soonest = next.date;
    const ahead = gap < 0 ? left.length : gap;
    rows.push(`| ${code} ${name} | ${course.done} | ${ahead} | ${last ? `${last.lesson.objectiveCode}${last.date ? `, ${nice(last.date)}` : ""}` : "none"} | ${next ? `${next.lesson.objectiveCode}${next.date ? `, ${nice(next.date)}` : ""}` : "finished"} |`);

    if (weeks && next) {
      const from = next.date ?? today;
      const batch = dated.slice(gap).filter(({ lesson, date }) => !written(lesson) && date !== null && date < addDays(from, weeks * 7)).map(({ lesson }) => lesson);
      // Lessons are often done faster than the timetable; the batch covers his recent pace too.
      const perWeek = slots.filter((s) => s.academic_term_id === term.id && s.subject_id === subjectId).length;
      const since = new Date(Date.now() - weeks * 7 * 86_400_000).toISOString();
      const pace = course.lessons.filter((lesson) => events.some((e) => e.objective_id === lesson.objectiveId && e.created_at >= since)).length;
      const want = Math.max(batch.length, perWeek * weeks + 2, pace);
      const chosen = dated.slice(gap).map(({ lesson }) => lesson).filter((lesson) => !written(lesson)).slice(0, want);
      const matchFile = path.resolve(`raw-library/_index/matches/${code}.json`);
      const matches = new Map<string, { passages?: Array<Record<string, unknown>> }>(existsSync(matchFile) ? (JSON.parse(readFileSync(matchFile, "utf8")).objectives as Array<{ objective_code: string; passages?: Array<Record<string, unknown>> }>).map((o) => [o.objective_code, o]) : []);
      const pack = readdirSync("curriculum-packages").find((dir) => dir.startsWith(code))!;
      const official = new Map((JSON.parse(readFileSync(path.join("curriculum-packages", pack, "objectives.json"), "utf8")) as Array<{ objective_code: string; supplement_text?: string }>).map((o) => [o.objective_code, o]));
      mkdirSync(BRIEFS, { recursive: true });
      writeFileSync(path.join(BRIEFS, `next-${code}.json`), JSON.stringify(chosen.map((lesson) => {
        const best = matches.get(lesson.objectiveCode)?.passages?.find((p) => p.kind === "read" && p.status === "confirmed");
        return {
          objective_code: lesson.objectiveCode, objective_text: lesson.text, command_word: lesson.commandWord, supplement_text: official.get(lesson.objectiveCode)?.supplement_text ?? null, topic: lesson.topicName, tier: lesson.tier,
          grounding: best ? { book: best.book, pages: `${best.page_start}-${best.page_end}`, heading: best.heading, snippet: String(best.snippet ?? "").slice(0, 400) } : null,
        };
      }), null, 1));
      detail.push(`${code}: brief for ${chosen.map((l) => l.objectiveCode.split("-").pop()).join(", ")}`);
    }
  }
  const drafts = [...notesLive.values()].filter((status) => status !== "approved").length;

  if (process.env.OPENIGCSE_TARGET === "production") {
    writeFileSync("docs/lesson-notes-status.md", `# How far ahead the lesson notes reach

Written by \`pnpm notes:horizon\` from the live timetable and progress; do not edit by hand. Whenever Ian asks about
notes, or asks for more, run \`OPENIGCSE_TARGET=production pnpm notes:horizon\` first and answer from the fresh table.

- **Checked:** ${nice(today)}
- **Every subject has notes until:** ${soonest ? `the lesson on ${nice(soonest)}, the first one without notes` : "the end of the timetable"}
- **Notes in the app:** ${notesLive.size}${drafts ? `, ${drafts} still draft (approve at /parent/notes)` : ", all approved"}

| Subject | Lessons done | Lessons ahead with notes | Notes run to | First lesson without notes |
| --- | --- | --- | --- | --- |
${rows.join("\n")}

Dates assume one new lesson in each timetabled period. Doing lessons early brings them forward, missing them pushes them
back. Keep every subject at least two weeks ahead.

**To add two more weeks:** \`OPENIGCSE_TARGET=production pnpm notes:horizon --brief=2\` writes one brief per subject to
\`raw-library/_index/briefs/next-<code>.json\`. Then follow [lesson-notes-writing.md](lesson-notes-writing.md) from step 3,
import, run \`pnpm notes:horizon\` again and commit this file with the notes.
`);
  }
  console.log(rows.join("\n"), "\n" + detail.join("\n"), `\nfirst gap ${soonest}`);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
