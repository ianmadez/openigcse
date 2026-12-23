import assert from "node:assert/strict";
import { test } from "node:test";

import { dueLabel, dueWork, homeworkBoard, type SetWork } from "./due";

const work = (id: string, category: string, state: SetWork["state"], scheduledDate: string, subjectCode = "0455"): SetWork => ({
  id, title: id, category, state, subjectCode, subjectName: subjectCode, scheduledDate,
});
const TODAY = "2026-12-24";

test("due work keeps late work, all open homework and today's papers, but not later papers or finished work", () => {
  const rows = dueWork(
    [
      work("next-week", "Homework", "scheduled", "2026-12-31"),
      work("later-quiz", "WeeklyQuiz", "scheduled", "2026-12-25"),
      work("today-quiz", "WeeklyQuiz", "scheduled", "2026-12-24"),
      work("late", "Homework", "in_progress", "2026-12-22"),
      work("done", "Homework", "handed_in", "2026-12-22"),
      work("draft", "Homework", "draft", "2026-12-24"),
    ],
    TODAY,
  );
  assert.deepEqual(rows.map((row) => row.assessment.id), ["late", "today-quiz", "next-week"]);
});

test("due labels", () => {
  assert.deepEqual([-2, -1, 0, 1, 4].map(dueLabel), ["2 days late", "1 day late", "Due today", "Due tomorrow", "Due in 4 days"]);
});

test("the homework board lists today's subjects once each, then others with homework out or to mark", () => {
  const board = homeworkBoard(
    [{ code: "0620", name: "Chemistry" }, { code: "0580", name: "Maths" }, { code: "0620", name: "Chemistry" }],
    [work("a", "Homework", "scheduled", "2026-12-23"), work("b", "Homework", "handed_in", "2026-12-23", "0580"), work("c", "WeeklyQuiz", "handed_in", "2026-12-23", "0610"), work("d", "Homework", "marked", "2026-12-23", "0478")],
    TODAY,
  );
  assert.deepEqual(board.map((row) => [row.subjectCode, row.today, row.open.length, row.toMark.length]), [
    ["0620", true, 0, 0],
    ["0580", true, 0, 1],
    ["0455", false, 1, 0],
  ]);
  assert.equal(board[2]!.open[0]!.daysLeft, -1);
});
