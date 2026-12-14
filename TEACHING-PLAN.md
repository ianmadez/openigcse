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

**Reminders (Stage D) live.** Push five minutes before each period. pg_cron ticks every five minutes inside Postgres
but only calls `/api/cron/period-reminders` when a period is actually due (migration `20261214000001`, to apply).

## Stage B: library into lessons (in progress, 2026-12-14)

Built and run:

- `python scripts/library-index.py [codes]` extracts every PDF page by page (PyMuPDF) into a local SQLite full-text
  index, `raw-library/_index/library.db`: 105 books, 21,391 text pages. Re-runs skip books already indexed (by hash).
- `python scripts/library-match.py <code>` ranks passages for every objective (BM25; main and IGCSE books boosted;
  review, index and glossary pages down-weighted; neighbouring pages merged, max 4; at most 2 per book) and writes
  `raw-library/_index/matches/<code>.json` with the full page text, status `suggested`. Done for all ten subjects:
  1,563 objectives, every one with candidates.
- `pnpm library:upload --subject=<code> [--dry-run]` upserts passages into `objective_passages` (migration
  `20261214000002_library_passages.sql`, repository `src/lib/data/objective-passages.ts`). Never overwrites a
  parent's pinned or hidden choice. Dry run against live: 0478 maps all 96 objectives, 288 passages.

Why local: Supabase free tier (500 MB database, 1 GB storage) cannot hold 4.7 GB of PDFs or 21k pages, so only chosen
passages are uploaded.

Next, in order:

1. Done 2026-12-14: OCR of the 18 scanned books with Tesseract (`library-index.py --ocr`), index now 25,371 text
   pages; matches re-run. Main book now leads 115/129 Geography and 53/164 History objectives (the rest go to
   notes covering Core content outside Option B). OCR text is good for search but garbles captions and diagrams,
   so scanned books must show page images in the lesson, not raw text (step 4, scanned books first).
2. Migrations through `20261214000003` are on live. CI (`.github/workflows/ci.yml`) runs `db push` on every push to
   `main`, so no manual push is needed.
3. Done 2026-12-14: confirmation by rule (`scripts/library-confirm.py`: best passage per kind and any >= 50% of it
   confirmed, < 30% or glossary/appendix/contents rejected, the rest suggested), spot-checked across subjects.
   All ten subjects uploaded to live: 12,868 passages.
4. Done 2026-12-14: page images for confirmed passages from scanned books and IGCSE textbooks (3,730 pages, 245 MB,
   WebP 900 px) in the private `library` bucket; 3,795 passages flagged `has_page_images`.
   (`scripts/library-pages.py`, `pnpm library:pages`.)
5. Next: `papers/` and `guides/` split into single questions linked to objectives.

**Lesson page built 2026-12-14:** `/learn/[objective code]` (Watch, Read, Try, Check, Up next) with a subject-coloured
spine, textbook tabs (page images or text), book exercises under Try, checkpoints marked in Postgres, previous and next
lessons. Linked from every lesson on the course page, the course's Next panel and Today's study block.

**Videos:** `pnpm videos:find --subject=<code>` searches YouTube per objective (no API key), keeps trusted IGCSE
channels, checks embedding, writes the package's `resources.json`; `pnpm videos:upload --subject=<code>` loads them.

## How several books per subject are reconciled

Nothing is thrown away and no book is picked over another for the whole subject. For each objective, every page of
every book in that subject is a candidate; they compete on relevance to that objective:

- Score = BM25 text relevance x category (textbooks 1.0, notes 0.95, workbooks 0.7, guides 0.5) x 1.35 for the main
  book x 0.8 for US open-licence books x 1.25 when the page's chapter heading names the topic x 0.3 for glossaries,
  indexes and contents pages.
- Pages are sorted into two kinds. **Read**: teaching text. **Practice**: textbook exercises, end-of-chapter
  questions, workbooks and guides (detected by heading, by book category, or by pages dense with numbered
  sub-questions). Each objective keeps up to 5 Read and 3 Practice passages; Practice feeds the Try step.
  Current totals: 8,517 Read and 4,646 Practice passages (`kind` column, migration `20261214000003`, to apply).
- Neighbouring pages merge into one passage (at most 4 pages). Up to 5 passages per objective, at most 2 from one book,
  so the learner gets the main book's explanation plus a second voice (a revision note, another textbook).
- What the learner sees: pinned, then confirmed, then suggested passages, in rank order; hidden ones never. The lesson
  shows the top one open and the rest as "Also in your library" tabs. A parent can pin, hide or reorder; re-runs never
  overwrite those choices.

## Done 2026-12-14

- **Past papers as single questions:** `scripts/split-questions.py` + `pnpm questions:upload`; 555 maths questions
  (paper reference, marks, image) linked to 182 lessons, under Try.
- **Library for parents:** `/parent/library` lists every book per subject (bulk and uploads) with lesson counts;
  `/parent/library/<book>` lists its passages by lesson with Pin and Hide. Upload from the app works as described
  below. Extracted text is reflowed and cleaned of OCR noise on display (`src/lib/lesson/reflow.ts`).
- **Video quality:** trusted exam channels only, at least 20,000 views; existing picks re-checked.

## Parent uploads from the app (dynamic, non-destructive)

Dad or sister adds a book from `/parent/library` and it flows into lessons without touching anything already there:

1. Upload in the browser: pick the PDF and the subject. Text is extracted **in the browser** with `pdfjs-dist`, and
   scanned pages are OCR'd in the browser with `tesseract.js` (as in touchline-os), so no server time and the PDF never
   has to be stored if storage is short.
2. Pages go to Postgres in batches (`library_books`, `library_pages` with a `tsvector`), household-scoped with RLS.
   Duplicate books are detected by SHA-256 and skipped.
3. A database function ranks the new book's pages for each of the subject's objectives using the same scoring, and
   adds rows to `objective_passages` as `suggested`. Existing passages, and every pinned or hidden choice, stay as they
   are; the new book only competes for the remaining slots or appears under "Also in your library".
4. Removing a book removes only its passages. The parent sees a progress bar per book (extracting, OCR, matching) and
   can review what was attached before the learner sees it.

The local pipeline (`scripts/library-*.py`) stays for the bulk library; both write the same `objective_passages`.
Database budget: page text only, about 3 KB a page, so roughly 30 MB per 10,000 pages.

## Size and how to keep it cheap

About 2,000 objectives across the ten subjects and 105 usable PDFs (about 25,600 pages).

- **Machine work, no AI tokens:** extracting, chunking, indexing and first-pass matching are scripts. They run
  once per book and are re-run only when a file's hash changes.
- **Session work, where tokens go:** confirming matches and writing notes. Work one topic at a time, reading only
  the top-ranked passages for that topic's objectives (never whole books), and cache every result by input hash so
  nothing is redone. Roughly one subject per session or two, biggest first (Biology 430, Physics 370, Maths 301).

## Khan Academy-style lessons (the target experience)

Everything happens inside a lesson page, with no leaving the app: watch, read, try, check, move on. Each lesson is a
vertical sequence of parts:

1. **Watch:** an embedded YouTube player for the objective (privacy-enhanced `youtube-nocookie.com`, with start and
   end times so only the relevant minutes play).
2. **Read:** the teaching notes (Stage A) with diagrams and worked examples, and the matched textbook pages (Stage B)
   in a side panel.
3. **Try:** worked example, then a near-identical question with hints revealed one step at a time.
4. **Check:** checkpoint questions scored in Postgres (already built), feeding mastery and spaced review.
5. **Up next:** the next lesson, with progress through the unit.

**Videos per lesson.** Resources already support `YouTubeVideo` with timestamps (`curriculum-packages/*/resources.json`,
16 for Biology today). Fill the rest by script: search YouTube per objective (yt-dlp `ytsearch`, no API key), keep
only trusted IGCSE channels (Cognito, FuseSchool, Free Science Lessons, Primrose Kitten, Khan Academy, Save My Exams,
The Organic Chemistry Tutor, Corbettmaths), check each is embeddable through YouTube oEmbed, and confirm the pick in a
session. Each lesson part can carry its own clip.

**Design.** Built with the `frontend-design` skill on the existing design tokens only (rule 6), mobile checked per
screen, motion respects reduced motion. Lesson page, video player, notes renderer (diagrams, charts, worked steps),
textbook side panel and hint stepper share one visual system with the rest of the app.

## Stage A: teaching notes per lesson

**Status 2026-12-14:** built. Schema `src/lib/lesson-notes/schema.ts`, table `lesson_notes`, `pnpm notes:import`
(notes plus their check questions as checkpoints), lesson renderer with diagrams and charts, parent review at
`/parent/notes` with per-unit bulk approve. 4 Biology notes written and live. Cadence: written **every two weeks for the lessons coming up next** (about 50 a time), approved the same way.
About 1,750 to go: follow
[docs/lesson-notes-writing.md](docs/lesson-notes-writing.md) (kick-off prompt, subagent prompt, quality bar).
`python scripts/notes-todo.py` shows what is left.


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

1. Finish Stage D setup. 2. Stage B (above). 3. Videos per lesson. 4. Stage A, grounded in B. 5. Khan-style lesson
page design. 6. Stage C, one feature at a time.
