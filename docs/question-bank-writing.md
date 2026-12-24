# Writing the question bank in a session

Questions are files under `question-bank/<subject code>/<batch>.json`, checked and imported with `pnpm bank`. The
database refuses an exact duplicate, so re-running any step is safe.

1. `OPENIGCSE_TARGET=production pnpm bank todo` writes briefs for the objectives that are short of questions.
2. One subagent per brief, with "Read docs/question-bank-writing.md, then write the questions for <brief>".
3. `pnpm bank check` until it reports no problems.
4. `pnpm bank blind`, then a different subagent solves each paper without the key (see "Solving").
5. `pnpm bank marks` lists every disagreement. Read each one and fix or delete the question; never just change the key.
6. `OPENIGCSE_TARGET=production pnpm bank import`, commit `question-bank/`, push.

## Writing

Each brief item is one syllabus objective with the number of questions it needs. The brief's `need` is a target, not a
quota: a one-line fact may deserve one fewer, a rich objective one or two more. Never pad. Write
`question-bank/<code>/<NN>.json` with the same NN as the brief: one JSON array, each entry one of

```json
{"kind":"MCQ","objective_code":"...","difficulty":"Standard","prompt":"...","options":["...","...","...","..."],"answer":"B","explanation":"..."}
{"kind":"ShortAnswer","objective_code":"...","difficulty":"Standard","prompt":"...","marks":3,"model_answer":"...","mark_scheme":"point (1); point (1); point (1)"}
{"kind":"CalculationTemplate", ...the same fields as ShortAnswer, showing the working in model_answer...}
{"kind":"Structured","objective_code":"...","difficulty":"ExamLevel","prompt":"the situation only","parts":[{"label":"a","prompt":"...","marks":2},{"label":"b","prompt":"...","marks":3}],"model_answer":"(a) ...\n(b) ...","mark_scheme":"(a) point (1); point (1). (b) ..."}
```

**What makes a question good enough**

- It tests exactly what the objective says, at the depth it says, in the syllabus's own terms. Extended objectives may
  ask more. Do not test anything outside the objective.
- It makes the learner think: apply it to a new situation, compare, spot an error, predict, work back from a result, or
  use given data. At most a third may be plain recall. Do not ask for the same fact twice in different words.
- Situations are specific and real (named quantities, places, organisms, firms), with figures that work out. Vary them;
  avoid the textbook's favourite example, and never repeat a context inside a batch.
- Multiple choice: every wrong option is a mistake a real learner makes (say to yourself which one), all four are the
  same kind of thing and about the same length, and exactly one is right with no argument. No "all of the above", no
  joke options, no giveaway wording. The right answer must not be the longest as a habit. Numeric options in ascending
  order. The explanation says why the right one is right and, where it helps, what the tempting mistake is; it never
  names a letter, because options are reordered.
- Written: use the command word properly (State, Describe, Explain, Calculate, Compare, Evaluate...). One mark for each
  creditworthy point, and the mark scheme lists them with (1). The model answer would earn full marks and reads like a
  very good candidate, not a list of keywords.
- Mix difficulty over the batch: about 20% Intro, 50% Standard, 30% ExamLevel.
- Work every calculation out twice. If you are not certain of a fact, write a different question.
- Original wording only. Never copy a past paper or a book.
- Everything is in the words: there are no pictures or tables on screen, so give data in a sentence or on separate lines.
- British spelling, plain and direct. No em dashes. Read `already_asked` and do not repeat it.
- Maths in `$...$` with LaTeX, and two backslashes in JSON (`"$\\frac{2}{3}$"`). Money: `"\\$5"`. Units as text: `5 m/s²`.
- Languages: 0530 asks in the way the exam does, with short original Spanish passages in the prompt where reading is
  tested, correct accents, and model answers in Spanish where the objective asks for it. 0500 gives short original
  passages to read, and writing tasks with a model answer and marks for content and style.
- History: accurate dates, names and figures only, both sides for "how far" questions.

When the file is written run `pnpm bank check --subject=<code>` and fix every problem in your own file. Report only the
file, the number of questions and anything you could not do.

## Solving

> Read `raw-library/_index/bank/blind/<name>.txt`. You have not seen the key. Answer every multiple-choice question
> yourself, working calculations out in full. For every written question, work out the answer yourself first and compare.
> Do not open `question-bank/`. Write `<name>.answers.json` beside it:
> `{"mcq":{"<key>":"B",...},"faults":[{"key":"<key>","fault":"what is wrong and what would be right"}]}`. Report a fault
> for a wrong or arguable answer, two right options, no right option, a mark scheme that does not add up, a question that
> cannot be answered from its own words, or one that is trivial or silly. Do not report matters of taste.
