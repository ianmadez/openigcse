import assert from "node:assert/strict";
import { describe, test } from "node:test";

import type { CourseLesson } from "@/lib/planning/course";

import { homeworkDates, lessonsAroundNow, longHomeworkDate, paperDate, planPaper, RECIPES, type PaperBankQuestion, type PaperKind } from "./paper";

const lesson = (number: number): CourseLesson => ({
  number, objectiveId: `o${number}`, objectiveCode: `EC-${number}`, text: `Lesson ${number}`, tier: "Core", commandWord: "", topicCode: "1",
  topicName: "T", unitCode: "1", mastery: 0, status: "upcoming",
});
const lessons = Array.from({ length: 8 }, (_, index) => lesson(index + 1));
const question = (id: string, objective: number, marks: number, difficulty: string, kind = "ShortAnswer", usedIn = 0): PaperBankQuestion => ({
  id, objectiveId: `o${objective}`, kind, prompt: id, marks, difficulty, usedIn,
});
const plan = (kind: PaperKind, taught: Record<string, string>, bank: PaperBankQuestion[] = [], ratios: Record<string, number> = {}) =>
  planPaper({ kind, today: "2026-12-24", lessons, taughtOn: new Map(Object.entries(taught)), ratios: new Map(Object.entries(ratios)), bank });
const WEEK = [1, 2, 3, 4, 5];

describe("paperDate", () => {
  test("homework is the next study day, over a weekend and a day off", () => {
    assert.equal(paperDate("Homework", "2026-12-24", WEEK), "2026-12-25");
    assert.equal(paperDate("Homework", "2026-12-25", WEEK), "2026-12-28");
    assert.equal(paperDate("Homework", "2026-12-24", WEEK, new Set(["2026-12-25"])), "2026-12-28");
  });
  test("weekly is this Friday, today included, and steps back over a day off", () => {
    assert.equal(paperDate("WeeklyQuiz", "2026-12-28", WEEK), "2027-01-01");
    assert.equal(paperDate("WeeklyQuiz", "2026-12-25", WEEK), "2026-12-25");
    assert.equal(paperDate("WeeklyQuiz", "2026-12-28", WEEK, new Set(["2027-01-01"])), "2026-12-31");
  });
  test("monthly is the last Friday, then next month's", () => {
    assert.equal(paperDate("MonthlyTest", "2026-12-24", WEEK), "2026-12-25");
    assert.equal(paperDate("MonthlyTest", "2026-12-26", WEEK), "2027-01-29");
  });
});

describe("planPaper", () => {
  test("covers only taught lessons: this week's first, then the weakest earlier ones", () => {
    const result = plan(
      "WeeklyQuiz",
      { o1: "2026-12-01", o2: "2026-12-02", o3: "2026-12-03", o4: "2026-12-21", o5: "2026-12-23" },
      [],
      { o1: 0.9, o2: 0.2, o3: 0.5 },
    );
    assert.deepEqual(result.focus.map((entry) => entry.code), ["EC-5", "EC-4", "EC-2", "EC-3"]);
  });
  test("an earlier lesson with a mistake still open comes before a weaker one without", () => {
    const result = planPaper({
      kind: "WeeklyQuiz", today: "2026-12-24", lessons, bank: [],
      taughtOn: new Map([["o1", "2026-12-01"], ["o2", "2026-12-02"], ["o3", "2026-12-03"], ["o5", "2026-12-23"]]),
      ratios: new Map([["o1", 0.9], ["o2", 0.2], ["o3", 0.5]]),
      mistakes: new Map([["o1", 2]]),
    });
    assert.deepEqual(result.focus.map((entry) => [entry.code, entry.why]).slice(1, 3), [["EC-1", "2 mistakes still to fix"], ["EC-2", "Earlier lesson, 20% so far"]]);
  });

  test("the bank and the missing questions always add up to the full paper", () => {
    const bank = [question("a", 4, 3, "Standard"), question("b", 5, 4, "ExamLevel", "Structured"), question("c", 5, 1, "Intro", "MCQ")];
    for (const kind of Object.keys(RECIPES) as PaperKind[]) {
      const result = plan(kind, { o4: "2026-12-21", o5: "2026-12-23" }, bank);
      assert.equal(result.pickedMarks + result.asks.reduce((sum, ask) => sum + ask.marks, 0), RECIPES[kind].marks, kind);
    }
  });

  test("a bank full of easy questions cannot fill a paper: exam-level marks are still asked for", () => {
    const bank = Array.from({ length: 40 }, (_, index) => question(`e${index}`, 5, 1, "Standard", "MCQ"));
    const result = plan("WeeklyQuiz", { o5: "2026-12-23" }, bank);
    assert.equal(result.pickedMarks, 8);
    assert.equal(result.asks.filter((ask) => ask.difficulty === "Exam level").reduce((sum, ask) => sum + ask.marks, 0), 8);
  });

  test("skips questions already on a paper, and is the same every time", () => {
    const bank = [question("used", 5, 4, "ExamLevel", "Structured", 1), question("new", 5, 4, "ExamLevel", "Structured")];
    const first = plan("Homework", { o5: "2026-12-23" }, bank);
    assert.deepEqual(first.picked.map((entry) => entry.id), ["new"]);
    assert.deepEqual(plan("Homework", { o5: "2026-12-23" }, [...bank].reverse()), first);
  });

  test("a quiet week falls back to the latest lessons; an unstarted subject says so", () => {
    assert.deepEqual(plan("Homework", { o1: "2026-11-01" }).focus.map((entry) => entry.code), ["EC-1"]);
    const fresh = plan("Homework", {});
    assert.equal(fresh.started, false);
    assert.deepEqual(fresh.focus.map((entry) => entry.code), ["EC-1"]);
  });
});

test("lessonsAroundNow takes the last taught and the next to come, in course order", () => {
  const taught = new Map([["o1", "2026-12-01"], ["o2", "2026-12-02"], ["o3", "2026-12-03"], ["o4", "2026-12-04"]]);
  assert.deepEqual(lessonsAroundNow(lessons, taught, 2, 2).map((entry) => entry.number), [3, 4, 5, 6]);
});

describe("homework dates", () => {
  test("midweek offers tomorrow, the day after, Monday and next week", () => {
    assert.deepEqual(homeworkDates("2026-12-22", WEEK), [
      { date: "2026-12-23", label: "Tomorrow" },
      { date: "2026-12-24", label: "Thursday" },
      { date: "2026-12-28", label: "Monday" },
      { date: "2026-12-29", label: "Tue 29 Dec" },
    ]);
  });
  test("given on a Friday, it is wanted on Monday", () => {
    assert.equal(homeworkDates("2026-12-25", WEEK)[0]!.label, "Monday");
  });
  test("long homework is due on a Monday at least two days away", () => {
    assert.equal(longHomeworkDate("2026-12-22", WEEK), "2026-12-28");
    assert.equal(longHomeworkDate("2026-12-27", WEEK), "2027-01-04");
    assert.equal(longHomeworkDate("2026-12-22", WEEK, new Set(["2026-12-28"])), "2026-12-29");
  });
  test("long homework is twice the paper", () => {
    const long = planPaper({ kind: "Homework", long: true, today: "2026-12-24", lessons, taughtOn: new Map([["o1", "2026-12-23"]]), ratios: new Map(), bank: [] });
    assert.equal(long.asks.reduce((sum, ask) => sum + ask.marks, 0), 20);
    assert.equal(long.minutes, 40);
  });
});
