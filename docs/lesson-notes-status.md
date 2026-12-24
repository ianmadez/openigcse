# How far ahead the lesson notes reach

Written by `pnpm notes:horizon` from the live timetable and progress; do not edit by hand. Whenever Ian asks about
notes, or asks for more, run `OPENIGCSE_TARGET=production pnpm notes:horizon` first and answer from the fresh table.

- **Checked:** Thu, 24 Dec 2026
- **Every subject has notes until:** the lesson on Wed, 3 Feb 2027, the first one without notes
- **Notes in the app:** 85, 44 still draft (approve at /parent/notes)

| Subject | Lessons done | Lessons ahead with notes | Notes run to | First lesson without notes |
| --- | --- | --- | --- | --- |
| 0455 Economics | 7 | 7 | EC-0455-2.2.2, Mon, 8 Feb 2027 | EC-0455-2.2.3, Mon, 15 Feb 2027 |
| 0460 Geography | 1 | 8 | GG-0460-1.3.3, Fri, 12 Feb 2027 | GG-0460-1.3.4, Fri, 19 Feb 2027 |
| 0478 Computer Science | 1 | 8 | CS-0478-1.2.3, Mon, 15 Feb 2027 | CS-0478-1.3.1, Mon, 22 Feb 2027 |
| 0500 English - First Language | 0 | 8 | EN-0500-2.1.2, Thu, 11 Feb 2027 | EN-0500-2.1.3, Thu, 18 Feb 2027 |
| 0580 Mathematics | 1 | 12 | MA-0580-C1.9.1, Tue, 2 Feb 2027 | MA-0580-C1.9.2, Fri, 5 Feb 2027 |
| 0610 Biology | 1 | 13 | BI-0610-1.3.3, Tue, 9 Feb 2027 | BI-0610-1.3.7, Wed, 10 Feb 2027 |
| 0620 Chemistry | 2 | 12 | CH-0620-2.2.5, Tue, 2 Feb 2027 | CH-0620-2.2.6, Mon, 8 Feb 2027 |
| 0625 Physics | 1 | 11 | PH-0625-1.2.4, Thu, 28 Jan 2027 | PH-0625-1.2.5, Wed, 3 Feb 2027 |

Dates assume one new lesson in each timetabled period. Doing lessons early brings them forward, missing them pushes them
back. Keep every subject at least two weeks ahead.

**To add two more weeks:** `OPENIGCSE_TARGET=production pnpm notes:horizon --brief=2` writes one brief per subject to
`raw-library/_index/briefs/next-<code>.json`. Then follow [lesson-notes-writing.md](lesson-notes-writing.md) from step 3,
import, run `pnpm notes:horizon` again and commit this file with the notes.
