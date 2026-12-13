# Teaching plan

Goal: an all-in-one homeschooling app. The learner opens any lesson and is taught it inside the app (explanation,
diagrams, worked examples, the matching textbook pages, practice and checks) with no parent sourcing material first.

**Use and responsibility.** Everything in `raw-library/` is for private use inside one household and is never
published or shared. The owner (Ian) decided this and takes full responsibility. `raw-library/` is gitignored.

## Where we are (2026-12-13)

**Library groundwork done.** `raw-library/` holds 160 files (4.7 GB), sorted per subject code into `textbooks/`,
`workbooks/`, `notes/`, `papers/`, `guides/` (candidate responses, examiner tips, learner guides) and `other/`.

- `raw-library/manifest.json` lists every file: code, category, title, pages, bytes, SHA-256, source, original path,
  edition and year where readable, `main` (the book shown first), `sample`, `current_edition`, licence for open books.
  `main_books` lists the ten main books. Removed junk and duplicates are listed under `removed`.
- Original Drive zips are kept in `raw-library/_zips/` (1.9 GB) until Stage B is proven; delete after.
- Re-sort after new drops: put zips or PDFs in `raw-library/<code>/`, run `python scripts/library-sort.py` from inside
  `raw-library/`, then redo the page-count, edition and `main` pass (see "Next session").

Main book per subject (learner's subjects):

| Code | Main book | Year | Notes |
| --- | --- | --- | --- |
| 0455 | Hoang & Ducie, Cambridge IGCSE and O Level Economics, 2nd ed | 2018 | Two other files are samples (10 and 35 pages) |
| 0460 | Cambridge IGCSE Geography, 2nd ed | ? | Strong notes: case studies, ZNotes |
| 0470 | Cambridge IGCSE Modern World History, Option B: The 20th Century | ? | Check Option B is his option |
| 0478 | OpenStax Introduction to Computer Science | 2026 | No IGCSE-specific book yet; weakest subject |
| 0500 | Cox, Cambridge IGCSE First Language English Coursebook, 4th ed | ? | Also learner guides and model answers |
| 0530 | Libro Libre: Spanish I and II | 2022 | Only book; no IGCSE Spanish material |
| 0580 | Pimentel & Wall, Cambridge IGCSE Mathematics Core and Extended, 4th ed | 2018 | Plus classified questions in `papers/` |
| 0610 | Mackean, Cambridge IGCSE Biology, 3rd ed | 2014 | |
| 0620 | Earl, Cambridge IGCSE Chemistry, 3rd ed | 2014 | |
| 0625 | Duncan & Kennett, Cambridge IGCSE Physics, 3rd ed | 2014 | Sang's Coursebook also present |

All Cambridge books from the Drive folders predate the current endorsed editions (2021-2026), so content must be
checked against the syllabus edition in `curriculum-packages/`. Current endorsed titles with ISBNs, if newer copies
are added later: 0580 Cambridge UP 3rd ed 2023; 0610 CUP 4th ed 9781108936767; 0620 CUP 5th ed 9781108951609; 0625 CUP
3rd ed 9781108888073; 0478 CUP 2nd ed 9781108915144; 0455 CUP 3rd ed 9781009814577; 0460 CUP 3rd ed 9781009535632;
0470 CUP Option B 9781009289597; 0500 CUP 6th ed 9781009528795; 0530 CUP 2nd ed 9781009821322.

Gaps: 0478 and 0530 have no IGCSE-specific material; no past-paper sets beyond 0580's classified questions. 0417,
0450, 0452 and 0486 are not his subjects and are only matched if enrolled. 11 ICT `.pptx` files are unconverted
(LibreOffice not installed). Open-licence books are US college level: use for diagrams and extension, paraphrase.

**Reminders (Stage D) built.** Push five minutes before each period via Supabase pg_cron ->
`/api/cron/period-reminders`. Migrations are on live. Left: two `vault.create_secret` rows, `CRON_SECRET` in Vercel,
redeploy, test on a phone.

## Next session: Stage B, chunk the library into lessons

1. `pnpm library:ingest --subject=<code>`: stream each PDF page by page with `pdfjs-dist`; text per page, downscaled
   page images for figures; split into chunks by heading; skip `sample` files. Prove on 0478 first (smallest).
2. Store: private household-scoped Storage bucket `library`; tables `library_chunks` and `objective_passages` with RLS
   and repositories in `src/lib/data/`, in one migration.
3. Match chunks to objectives with Postgres full-text search, `main` books ranked first, then confirm the best pages
   per objective in a session here. Parent can pin or unpin passages.
4. Lesson Learn step shows "Textbook: pages 112-114" with text and page images, and opens the book at that page.
5. `papers/` and `guides/`: split into single questions linked to objectives for practice and timed papers.

## Stage A: teaching notes per lesson

Written in Claude Code sessions (no API key), a unit at a time, as `lesson-notes/<code>/<objective-id>.json`, imported
like `pnpm import` into a `lesson_notes` table (draft or approved, blocks jsonb, input hash). Blocks: explanation, key
terms, step-by-step worked example, common mistakes, command-word exam tip, diagram (Mermaid or SVG), chart, and
check-yourself questions that also land in the question bank as drafts. Grounded in the syllabus wording and the
Stage B passages. Draft until a parent approves; replaces the YouTube search link in the Learn step. Start with
Biology, then the rest; 0478 and 0530 first among the thin subjects.

## Stage C: study habits

| Habit | Feature |
| --- | --- |
| Doing and thinking, not rereading | Every lesson ends in active recall |
| Syllabus as a tick-sheet | Printable tick-sheet per subject on `/progress`, ticks from mastery |
| 1-5 day subject blocks | Optional block mode in the week builder |
| Timed papers, then weight weak subjects | Exam-conditions mode; planner shifts minutes to subjects below target |
| Daily goals | Morning check-in on `/today` with estimates and an end-of-day review |
| Reread mistakes before exams | Mistake-notebook digest a few days before each exam |
| Sleep and stress | Exam-week bedtime reminder; break suggestions |
| Explain to others | "Teach it back" task, checked in a session |

## Order

1. Finish Stage D setup. 2. Stage B (above). 3. Stage A, grounded in B. 4. Stage C, one feature at a time.
