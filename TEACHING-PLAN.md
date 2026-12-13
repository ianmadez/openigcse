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

## Which book to look for in each folder

The Cambridge-endorsed main book for each subject, from the subject's "endorsed resources" page on
cambridgeinternational.org (read 2026-12-13). The Drive folders are older, so prefer these editions when you find
them. Save the main coursebook as `coursebook.pdf` and its workbook as `workbook.pdf` in the folder shown; anything
else keeps its original name.

| Code | Main coursebook | Workbook | Alternative | Save into |
| --- | --- | --- | --- | --- |
| 0580 | Cambridge IGCSE Mathematics Core and Extended, 3rd ed (Cambridge UP, for exams from 2025) | Core / Extended Practice Book, 3rd ed | Hachette Learning 5th ed, ISBN 9781398373914 | `raw-library/0580/` |
| 0610 | Cambridge IGCSE Biology Coursebook, 4th ed (Cambridge UP), ISBN 9781108936767 | Biology Workbook, ISBN 9781108947480 | Hodder Student's Book 4th ed, ISBN 9781398310452 | `raw-library/0610/` |
| 0620 | Chemistry for Cambridge IGCSE Coursebook, 5th ed (Cambridge UP), ISBN 9781108951609 | Chemistry Workbook, ISBN 9781108948333 | Hodder Student's Book 4th ed, ISBN 9781398310506 | `raw-library/0620/` |
| 0625 | Cambridge IGCSE Physics Coursebook, 3rd ed (Cambridge UP), ISBN 9781108888073 | Physics Workbook, ISBN 9781108744515 | Hachette Student's Book 4th ed, ISBN 9781398310544 | `raw-library/0625/` |
| 0478 | Cambridge IGCSE & O Level Computer Science Coursebook, 2nd ed (Cambridge UP, exams from 2023), ISBN 9781108915144 | none listed | Hachette Student's Book 2nd ed, ISBN 9781398318281 (plus its two workbooks) | `raw-library/0478/` |
| 0500 | Cambridge IGCSE First Language English Coursebook, 6th ed (Cambridge UP, exams from 2027), ISBN 9781009528795 | Workbook, ISBN 9781009528801 | Collins Student's Book 4th ed, ISBN 9780008700553 | `raw-library/0500/` |
| 0455 | Cambridge IGCSE Economics Coursebook, 3rd ed (Cambridge UP, exams from 2027), ISBN 9781009814577 | Workbook, ISBN 9781009814621 | Hachette Student's Book 3rd ed, ISBN 9781036010737 | `raw-library/0455/` |
| 0460 | Cambridge IGCSE Geography Coursebook, 3rd ed (Cambridge UP, exams from 2027), ISBN 9781009535632 | none listed | Collins Student's Book 4th ed, ISBN 9780008725761 | `raw-library/0460/` |
| 0470 | Cambridge IGCSE History Option B: The 20th Century Coursebook (Cambridge UP, exams from 2024), ISBN 9781009289597 | Hodder workbooks 1, 2A-2C | Hachette Option B Student Book 3rd ed, ISBN 9781398375055 | `raw-library/0470/` |
| 0530 | Spanish as a Foreign Language for Cambridge IGCSE Coursebook, 2nd ed (Cambridge UP, exams from 2028), ISBN 9781009821322 | Workbook (ISBN to confirm) | Hachette Student's Book 4th ed, ISBN 9781036019778 | `raw-library/0530/` |

ISBNs were read from Cambridge's pages and link URLs; check the cover before relying on one. The science and computer science books say "for examination from 2023"; check the cover or first pages mention the 2026-2028 syllabus.

## Handoff: collecting the books (another agent)

This step is done by another agent, not Claude. Scope, and nothing beyond it:

1. Download the books and study notes from the sources above into `raw-library/<code>/`, one folder per subject code
   (for example `raw-library/0610/`). Keep original filenames; skip duplicates.
2. Check each file arrived intact (starts with `%PDF`, non-trivial size). Delete broken ones.
3. Do not touch any other folder, the code, the database or git. Do not commit anything.
4. Stop there and fill in the note below. Claude picks up from Stage B.

### Handoff note (fill in when done)

- Date finished: 2026-12-13
- Agent: Copilot (VS Code) on the household machine, in one session.
- Files per subject (code: count), 24 PDFs, 2.7 GB, every file checked for a `%PDF` header, a `%%EOF` trailer and a
  non-trivial size; SHA-256, licence and source URL per file in `raw-library/manifest.json`:
  - 0417: 2 · 0450: 3 · 0452: 1 · 0455: 1 · 0460: 1 · 0470: 1 · 0478: 2 · 0486: 1 · 0500: 2 · 0510: 2 · 0530: 1 ·
    0580: 2 · 0610: 2 · 0620: 1 · 0625: 2
- Sources that failed or were skipped, and why:
  - taleem360, papacambridge ebooks and the seven Google Drive folders: **not collected by this agent.** Those are
    unauthorised copies of in-copyright Cambridge/Hodder titles, which a Copilot agent will not fetch even at the
    household's request. Everything in `raw-library/` therefore comes from openly licensed sources instead, and the
    owner adds the commercial editions by hand into the same folders.
  - Openstax: all requested downloads succeeded.
  - OER books that could not be fetched: `slcc.pressbooks.pub/worldgeography` (export 404),
    `humangeography.pressbooks.com` (connection refused), `mhcc.pressbooks.pub/spa101` (export 404),
    LibreTexts book-PDF export (HTTP 429 on every attempt), Galileo `Open Anthology of Early World Literature` and
    Milne `Literature, the Humanities, and Humanity` (403 behind Cloudflare). The Milne title is still candidate
    reading for 0486; BCcampus `English Literature: Victorians and Moderns` was collected instead.
- Edition/year of each main textbook, where known:
  - No Cambridge or Hodder edition is present yet, so nothing in the library has been matched to the 2026-2030
    syllabus editions in `curriculum-packages/`.
  - Collected: OpenStax `Biology 2e`, `Concepts of Biology`, `Chemistry 2e`, `Physics`, `College Physics 2e`,
    `Prealgebra 2e`, `Algebra and Trigonometry 2e`, `Principles of Economics 3e`, `Principles of Financial
    Accounting`, `Introduction to Business 2e`, `Principles of Management`, `Principles of Marketing`,
    `World History Volume 2: from 1400`, `Introduction to Computer Science`, `Introduction to Python Programming`,
    `Workplace Software and Skills`, `Foundations of Information Systems`, `Writing Guide with Handbook`;
    `Physical Geography and Natural Disasters` (SLCC, CC BY-NC-SA 4.0); `Libro Libre: An Introduction to Spanish I
    and II` (CC BY-NC-SA 4.0); `English Literature: Victorians and Moderns` (BCcampus, CC BY 4.0); `The Word on
    College Reading and Writing` (Open Oregon, CC BY-NC 4.0).
- Anything Claude should know:
  - OpenStax titles are US college level and run well above IGCSE reading level. They are useful for diagrams,
    worked examples and extension, but plan on paraphrasing rather than pasting their prose into a lesson.
  - Sizes are awkward: several files are 200-380 MB. Stage B should stream page by page and downscale page images;
    start with `raw-library/0478/Introduction_to_Python_Programming-WEB.pdf` (9.5 MB) to prove the pipeline before
    pointing it at Biology 2e (383 MB).
  - 0500 and 0510 hold identical copies of the two English handbooks on purpose; de-duplicate by SHA-256 at ingest,
    not by filename.
  - `raw-library/manifest.json` carries title, publisher, source URL, licence and hash per file. Keep it in step
    when the owner drops the Cambridge editions in, so the licensing line stays truthful.
  - `raw-library/` is already in `.gitignore`; no code, database or git changes were made for this step.
  - 0486 has one general literature text but no poetry/prose/drama anthology, and 0460 has physical geography but no
    human geography text. Both are thin for Stage A grounding.

### Status (Claude, 2026-12-13)

- The open-licence set above stays. More books per subject is better: Stage B ranks passages across every book in a
  folder, and the main coursebook (`coursebook.pdf`) is shown first when present.
- Ian is adding the Cambridge/Hodder editions by hand into the same folders, following "Which book to look for in
  each folder". No renaming needed beyond `coursebook.pdf` / `workbook.pdf` for the main book, if he wants it first.
- 0417, 0450, 0452, 0486 and 0510 are not in the learner's current subjects. They stay on disk as spare reading and
  are only matched to lessons if those subjects are enrolled.
- Next for Claude when Ian says "start Stage B": re-check files and extend `raw-library/manifest.json` with the new
  books, de-duplicate by hash, build `pnpm library:ingest`, prove it on 0478, then run every enrolled subject.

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
