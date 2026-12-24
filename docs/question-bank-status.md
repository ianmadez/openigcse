# What is left to write and check

Stopped on 24 Dec 2026 at Ian's request, to save tokens. Work through this one piece at a time, without parallel
subagents. How to write, solve and import: [question-bank-writing.md](question-bank-writing.md). Update this file as
pieces land.

**Live and finished:** Economics 221, Geography 376, Computer Science 280, English 120, Spanish 208, Chemistry 741.
These were written, solved by a separate solver and corrected.

**Written in `question-bank/`, not imported.** `pnpm bank import` takes a whole subject folder, so finish the subject
first.

| Subject | Ready | Left to do |
| --- | --- | --- |
| Physics 0625 | 01 to 07 solved and corrected | 08 and 09 are solved: apply the 10 marking faults from `pnpm bank marks --subject=0625` |
| History 0470 | 01 to 03 solved and corrected | 04 and 05 (159 questions): solve, and look up the dates and figures, which the writer did not |
| Maths 0580 | 01 to 04 solved and corrected | 05 and 06: solve, and fix 4 texts where money and maths dollar signs clash. 07 (25 objectives, MA-0580-E7.4.3 to E9.7.2) is not written |
| Biology 0610 | 01 to 08 solved and corrected | 09 to 11: run `pnpm bank check`, then solve |

- Fix faults in the JSON files. Never re-run the writers' build scripts in `raw-library/_index/bank/`: they overwrite
  the corrections. The briefs and solvers' answers are in that folder, on Ian's computer only.
- `pnpm bank marks` goes on listing faults that are already corrected; compare with the question before editing.
- A later full pass is only needed for a new syllabus edition or an objective that runs short: `pnpm bank todo`.

**Lesson notes** are a separate, continuing job: see [lesson-notes-status.md](lesson-notes-status.md).
