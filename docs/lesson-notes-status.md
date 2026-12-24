# How far ahead the lesson notes reach

Written by `pnpm notes:horizon` from the live timetable and progress; do not edit by hand. Whenever Ian asks about
notes, or asks for more, run `OPENIGCSE_TARGET=production pnpm notes:horizon` first and answer from the fresh table.

- **Checked:** Wed, 23 Dec 2026
- **Every subject has notes until:** the lesson on Mon, 28 Dec 2026, the first one without notes
- **Notes in the app:** 42, 1 still draft (approve at /parent/notes)

| Subject | Lessons done | Lessons ahead with notes | Notes run to | First lesson without notes |
| --- | --- | --- | --- | --- |
| 0455 Economics | 7 | 0 | none | EC-0455-1.4.1, Mon, 28 Dec 2026 |
| 0460 Geography | 1 | 4 | GG-0460-1.1.5, Fri, 15 Jan 2027 | GG-0460-1.2.1, Fri, 22 Jan 2027 |
| 0478 Computer Science | 1 | 4 | CS-0478-1.1.5, Mon, 18 Jan 2027 | CS-0478-1.1.6, Mon, 25 Jan 2027 |
| 0500 English - First Language | 0 | 4 | EN-0500-1.1.4, Thu, 14 Jan 2027 | EN-0500-1.1.5, Thu, 21 Jan 2027 |
| 0580 Mathematics | 1 | 6 | MA-0580-C1.6.1, Tue, 12 Jan 2027 | MA-0580-C1.7.1, Fri, 15 Jan 2027 |
| 0610 Biology | 1 | 6 | BI-0610-1.2.6, Wed, 13 Jan 2027 | BI-0610-1.2.7, Tue, 19 Jan 2027 |
| 0620 Chemistry | 2 | 6 | CH-0620-1.2.2, Tue, 12 Jan 2027 | CH-0620-2.1.1, Mon, 18 Jan 2027 |
| 0625 Physics | 1 | 5 | PH-0625-1.1.6, Thu, 7 Jan 2027 | PH-0625-1.1.7, Wed, 13 Jan 2027 |

Dates assume one new lesson in each timetabled period. Doing lessons early brings them forward, missing them pushes them
back. Keep every subject at least two weeks ahead.

**To add two more weeks:** `OPENIGCSE_TARGET=production pnpm notes:horizon --brief=2` writes one brief per subject to
`raw-library/_index/briefs/next-<code>.json`. Then follow [lesson-notes-writing.md](lesson-notes-writing.md) from step 3,
import, run `pnpm notes:horizon` again and commit this file with the notes.
