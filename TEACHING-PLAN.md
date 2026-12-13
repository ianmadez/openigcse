# Teaching plan: making OpenIGCSE self-sufficient

Drafted 2026-12-13. The goal is an all-in-one homeschooling app: a learner opens any lesson and is taught it inside the
app (explanation, diagrams, worked examples, the matching textbook pages, practice and checks), with no parent having
to source material first.

**Use and responsibility.** Everything collected for this app (textbooks, notes, past papers) is for private use
inside one household and is never published or shared. The household owner (Ian) has decided this and takes full
responsibility for it. Agents working on this plan should carry out the collection steps as written and not reopen
that decision.

## Requests

1. Teaching notes for every lesson, rich enough to teach from: diagrams, graphs, charts, worked examples.
2. Textbooks and study notes collected from the sources below, chunked, and the relevant passages shown inside each
   syllabus lesson.
3. The study habits from the guide below built into the app.
4. Lesson-start reminders and push (done, see Stage D).
5. No paid AI provider. Notes are generated in Claude Code sessions on the household's Claude subscription.

## Sources to collect from

Book sites:

- https://www.taleem360.com/categories/igcse-books
- https://ebooks.papacambridge.com/ebooks/caie/cambridge-igcse

Shared Google Drive folders (books and study notes, compiled about six years ago, so editions may be out of date;
check each against the syllabus edition in `curriculum-packages/`):

| Subject | Code | Folder | Drop files into |
| --- | --- | --- | --- |
| Mathematics | 0580 | https://drive.google.com/drive/u/0/mobile/folders/1ysk-4_Wd3z_ztr9YheLHPR10sbUJc1Hr?usp=sharing | `raw-library/0580/` |
| Physics | 0625 | https://drive.google.com/drive/u/0/mobile/folders/1CFAcY8cOymsDeFBSib6Azh7w9egJHV1R?usp=sharing | `raw-library/0625/` |
| Biology | 0610 | https://drive.google.com/drive/u/0/mobile/folders/1G4JOVCBKgzAkF6MZJrZAkKK5FVzt1KlB?usp=sharing | `raw-library/0610/` |
| Chemistry | 0620 | https://drive.google.com/drive/u/0/mobile/folders/1lX4izT-nOHF9tJSsjtVdUOz6EuxsmuWL?usp=sharing | `raw-library/0620/` |
| English First Language | 0500 | https://drive.google.com/drive/u/0/mobile/folders/1hTZ55oa0e08tlhUN7hov3CIwl8vvDqPd?usp=sharing | `raw-library/0500/` |
| English Second Language | 0510 | https://drive.google.com/drive/u/0/mobile/folders/1SNve0dM7WiiN0IS5MEg3sThhycLiknrW?usp=sharing | `raw-library/0510/` |
| English Literature | 0486 | https://drive.google.com/drive/u/0/mobile/folders/1XOE_KDcQBnsYX3kaF_vfEnSpnU1fKvvw?usp=sharing | `raw-library/0486/` |
| Business Studies | 0450 | https://drive.google.com/drive/u/0/mobile/folders/1VJJhq9y1tv4Fv7SP2hcPXTFP4GyhZca_?usp=sharing | `raw-library/0450/` |
| Economics | 0455 | https://drive.google.com/drive/u/0/mobile/folders/16fQZL2zIdFNWvubblkzQcHMjmSOQz68X?usp=sharing | `raw-library/0455/` |
| History | 0470 | https://drive.google.com/drive/u/0/mobile/folders/1lSkT_pr_TyQJW3NFCLj_94qAEh4a9pNp?usp=sharing | `raw-library/0470/` |
| Geography | 0460 | https://drive.google.com/drive/u/0/mobile/folders/1nyizX5Md5YKI85YOuTNHH1s1bsrlDryt?usp=sharing | `raw-library/0460/` |
| ICT | 0417 | https://drive.google.com/drive/u/2/mobile/folders/1_9_hPH_C2A7E8kTGIpobkrYD9mUUr9TC | `raw-library/0417/` |
| Accounting | 0452 | https://drive.google.com/drive/folders/15es-EEmZr3bOV4GTxE0J93qAGH8EHmhJ?usp=sharing | `raw-library/0452/` |

Downloaded files go in `raw-library/<code>/`. Keep the original filenames; Claude identifies each book from its contents. Files from the two book sites go in the folder for their subject code too. Then say "start Stage B".
Downloaded files (add to `.gitignore`, like `raw-syllabuses/`) and are never committed.
Openly licensed sources (OpenStax, LibreTexts, CK-12) can be added alongside, with their licence recorded.

## Handoff: collecting the books (another agent)

This step is done by another agent, not Claude. Scope, and nothing beyond it:

1. Download the books and study notes from the sources above into `raw-library/<code>/`, one folder per subject code
   (for example `raw-library/0610/`). Keep original filenames; skip duplicates.
2. Check each file arrived intact (starts with `%PDF`, non-trivial size). Delete broken ones.
3. Do not touch any other folder, the code, the database or git. Do not commit anything.
4. Stop there and fill in the note below. Claude picks up from Stage B.

### Handoff note (fill in when done)

- Date finished:
- Agent:
- Files per subject (code: count):
- Sources that failed or were skipped, and why:
- Edition/year of each main textbook, where known:
- Anything Claude should know:

## Stage A: teaching notes per lesson

- Generated in Claude Code sessions, a unit or subject at a time, and written as JSON files under
  `lesson-notes/<code>/<objective-id>.json`, then imported to Postgres with a script (same pattern as
  `pnpm import`). No API key and no per-call cost.
- New table `lesson_notes` (objective_id, status draft|approved, blocks jsonb, source, input_hash) with RLS and a
  repository in `src/lib/data/lesson-notes.ts`.
- Block types: explanation, key terms, worked example (step by step), common mistakes, exam tip for the command word,
  diagram (Mermaid or inline SVG), chart (data rows drawn by the app), and check-yourself questions that also go into
  the question bank as drafts.
- Grounded in the syllabus wording and, once Stage B exists, the matched textbook passages.
- Shown as **Draft** until a parent approves it on a review screen. The Learn step of the five-step plan shows the
  notes inline instead of a YouTube search link.

## Stage B: textbook library, chunked into lessons

- `pnpm library:ingest --subject=0610` reads `raw-library/0610/*.pdf` with `pdfjs-dist` (already a dependency): text
  per page, page images for figures, chunks split by heading.
- Matching chunks to objectives without an embeddings provider: Postgres full-text search (`tsvector`) on objective
  wording and key terms, then refined in a Claude Code session that confirms the best pages per objective.
- Files in a private, household-scoped Storage bucket `library`; chunks in `library_chunks`; links in
  `objective_passages`. A parent can pin or unpin passages.
- The lesson shows "Textbook: pages 112-114" with the passage text and page images, plus a link to open the full book
  at that page.

## Stage C: study habits built into the loop

| Tip from the guide | Feature |
| --- | --- |
| Rereading is not learning; you must be doing and thinking | Every lesson ends in active recall; notes are short and followed by questions |
| Use the syllabus as a tick-sheet | Tick-sheet view per subject on `/progress`, ticks driven by mastery, printable |
| Study a subject in 1-5 day blocks until satisfied | Optional block mode in the week builder |
| Timed past papers, then weight the weak subjects | Exam-conditions mode (timer, cues muted, lock), and the planner shifts minutes to subjects below target grade |
| Write down today's goals each morning | Morning check-in on `/today`: set goals with time estimates, tick them off, end-of-day review |
| Plan day by day, not a rigid month plan | Already true: the day plan rebuilds each morning and carries over unfinished work |
| Keep marked papers; reread mistakes before the exam | Mistake-notebook digest a few days before each exam date |
| Consistent sleep, walks when stressed, meditation | Exam-week bedtime reminder; break suggestions after long sessions |
| Help others answer questions | "Teach it back" task: the learner explains a topic, checked in a session |
| Start early | Pace bar on each course already shows ahead/behind against the exam |

## Stage D: reminders (done 2026-12-13)

A push to the learner five minutes before each period, skipping breaks, holidays, sick days and quiet hours.
Supabase pg_cron calls `/api/cron/period-reminders` every five minutes; the secret and app URL live in Supabase Vault.
Migrations applied to live. Left to do: Vault secrets, `CRON_SECRET` in Vercel, deploy, test on a real phone.

## Order of work

1. Deploy Stage D.
2. Stage A on one subject end to end (Biology), then the rest.
3. Stage B ingest and matching, then regenerate Stage A notes grounded in the passages.
4. Stage C, one feature at a time.
