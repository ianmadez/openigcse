# Writing lesson notes in a session

How a Claude Code session writes teaching notes for every lesson, cheaply and resumably. Notes are files under
`lesson-notes/<subject code>/<objective code>.json`, validated by `src/lib/lesson-notes/schema.ts`, imported with
`pnpm notes:import`, shown to the learner as Draft until a parent approves them at `/parent/notes`.

## Cadence

Every two weeks, write notes for the lessons the learner reaches next (about 50), not the whole syllabus at once:

> Read TEACHING-PLAN.md and docs/lesson-notes-writing.md. Write lesson notes for the next 50 lessons on the
> learner's timetable, then import them.

## Kick-off prompt for a full run (paste into a new session)

> Read TEACHING-PLAN.md and docs/lesson-notes-writing.md. Write lesson notes for every lesson in all subjects,
> following this procedure, subject by subject in the order given. Use subagents in parallel, one brief each. Import
> each subject when it is done. Stop and recap when usage runs low; the next session continues from the files.

## Procedure

1. `python scripts/notes-todo.py` shows what is left per subject (subjects already written are skipped).
2. For the next subject: `python scripts/notes-todo.py <code> --batches 10` writes briefs to
   `raw-library/_index/briefs/<code>-NN.json` (10 objectives each, with the best textbook heading and snippet).
3. Dispatch one general-purpose subagent per brief, 6 to 8 at a time, with the subagent prompt below.
4. When a wave finishes: `pnpm notes:import --subject=<code> --dry-run`. Fix any file it rejects (the error names the
   file and field), then `OPENIGCSE_TARGET=production pnpm notes:import --subject=<code>`.
5. Commit `lesson-notes/<code>/` and push. Next subject.

Order (thinnest books and videos first): 0530, 0460, 0500, 0478, 0470, 0455, 0610, 0625, 0620, 0580.

## Subagent prompt

> You write IGCSE teaching notes as JSON files. Read `lesson-notes/0610/BI-0610-1.2.4.json` and
> `lesson-notes/0610/BI-0610-1.1.1.json` as the pattern, and `src/lib/lesson-notes/schema.ts` for the exact format.
> Then read the brief `<brief path>`. For each objective in it, write
> `lesson-notes/<subject code>/<objective_code>.json`. Do not read textbooks; the brief's grounding snippet is enough.
> Report only the files written and any objective you could not do.

## Quality bar for every note

- Teach exactly what the objective says, at IGCSE depth, in the syllabus's own terms. Definitions word-for-word where
  the syllabus gives them. No content beyond the objective except one short "why it matters" line.
- `summary`: one sentence the learner could repeat back.
- Blocks, in this order where they apply: explanation (short paragraphs, bold the key words), key_terms, a diagram
  when the idea is visual (static SVG with its own white background, labelled, no scripts), a chart only for real
  data, a worked_example (always for Calculate, Determine, Explain, Describe), mistakes (the errors examiners report),
  exam_tip tied to the command word.
- `checks`: 2 to 4 multiple-choice questions, four plausible options, one clearly right, each with an explanation.
  They become the lesson's checkpoints.
- Maths in `$...$`. British spelling. Plain, warm, direct; no filler.
- `sources`: the syllabus line and the grounding book and pages from the brief.

## Cost and time

About 1,750 notes. With 6 to 8 subagents in parallel, roughly 8 to 12 notes a minute: 3 to 6 hours of running time,
usually split over 2 to 4 sittings by subscription usage limits. Every step is resumable from the files.

How far the notes reach, and how to brief the next two weeks: [lesson-notes-status.md](lesson-notes-status.md).
