import assert from "node:assert/strict";
import { test } from "node:test";

import { buildCourse, coursePace, nextLessons } from "./course";
import { buildWeek, interleave, shareMinutes, suggestTerms, termEndFrom, termWeeks, weekNumberOf, weekStartOf } from "./autoWeek";
import { lessonPlan, taskFor } from "./lesson";

const topics = [
  { code: "2", name: "Two", sequence: 2, subtopics: [{ code: "2.1", name: "Two one" }] },
  { code: "1", name: "One", sequence: 1, subtopics: [{ code: "1.1", name: "One one" }, { code: "1.2", name: "One two" }] },
];
const objective = (id: string, topicCode: string) => ({
  id,
  code: id,
  text: `Objective ${id}`,
  tier: "Core",
  commandWords: ["Describe"],
  topicCode,
  topicName: topicCode,
});

test("buildCourse orders by unit sequence, then subtopic, then input order", () => {
  const course = buildCourse({
    topics,
    objectives: [objective("c", "2.1"), objective("b", "1.2"), objective("a", "1.1"), objective("x", "9.9")],
    progress: new Map(),
  });
  assert.deepEqual(course.lessons.map((lesson) => lesson.objectiveId), ["a", "b", "c", "x"]);
  assert.deepEqual(course.units.map((unit) => unit.name), ["One", "Two", "Other objectives"]);
  assert.equal(course.lessons[0]!.number, 1);
});

test("the next lesson is the first uncovered one, and covered lessons count as done or secure", () => {
  const course = buildCourse({
    topics,
    objectives: [objective("a", "1.1"), objective("b", "1.2"), objective("c", "2.1")],
    progress: new Map([
      ["a", { covered: true, mastery: 0.9 }],
      ["c", { covered: true, mastery: 0.2 }],
    ]),
  });
  assert.equal(course.next?.objectiveId, "b");
  assert.deepEqual(course.lessons.map((lesson) => lesson.status), ["secure", "next", "done"]);
  assert.equal(course.done, 2);
  assert.deepEqual(nextLessons(course, new Set(["b"])), []);
});

test("coursePace keeps a fifth back for revision", () => {
  assert.equal(coursePace({ total: 40, done: 0, weeklyMinutes: 80, weeksLeft: 40 }).state, "on-track");
  assert.equal(coursePace({ total: 40, done: 0, weeklyMinutes: 80, weeksLeft: 22 }).state, "tight");
  assert.equal(coursePace({ total: 40, done: 0, weeklyMinutes: 80, weeksLeft: 10 }).state, "behind");
  assert.equal(coursePace({ total: 40, done: 40, weeklyMinutes: 80, weeksLeft: 10 }).state, "finished");
  assert.equal(coursePace({ total: 40, done: 0, weeklyMinutes: 0, weeksLeft: 10 }).state, "unknown");
});

test("buildWeek spreads subjects, adds breaks and one revision period, and respects the daily cap", () => {
  const slots = buildWeek(
    [
      { subjectId: "m", name: "Maths", weeklyMinutes: 200 },
      { subjectId: "b", name: "Biology", weeklyMinutes: 120 },
      { subjectId: "e", name: "English", weeklyMinutes: 160 },
    ],
    { days: [1, 2, 3, 4, 5], dayStart: 8 * 60, dailyCap: 160 },
  );
  const lessons = slots.filter((slot) => slot.slotType !== "break");
  assert.equal(lessons.filter((slot) => slot.slotType === "revision").length, 1);
  for (const day of [1, 2, 3, 4, 5]) {
    const today = lessons.filter((slot) => slot.dayOfWeek === day);
    assert.ok(today.length <= 4, `day ${day} has ${today.length} lessons`);
    const ordered = slots.filter((slot) => slot.dayOfWeek === day).sort((a, b) => a.startMinutes - b.startMinutes);
    for (let index = 1; index < ordered.length; index += 1) assert.equal(ordered[index]!.startMinutes, ordered[index - 1]!.endMinutes);
  }
  assert.equal(lessons.filter((slot) => slot.subjectId === "m").length, 5);
  assert.ok(slots.some((slot) => slot.slotType === "break"));
});

test("interleave avoids the same subject twice in a row", () => {
  const order = interleave(["a", "a", "b", "b", "c"]);
  for (let index = 1; index < order.length; index += 1) assert.notEqual(order[index], order[index - 1]);
});

test("shareMinutes splits the week into whole lessons per subject", () => {
  assert.equal(shareMinutes(600, 5), 120);
  assert.equal(shareMinutes(600, 0), 0);
  assert.equal(shareMinutes(60, 6), 40);
});

test("term helpers count weeks for the parent", () => {
  const [first, second] = suggestTerms("2027-01-06", 2027);
  assert.equal(first!.startsOn, "2027-01-11");
  assert.equal(first!.endsOn, "2027-04-02");
  assert.equal(termWeeks(first!.startsOn, first!.endsOn), 12);
  assert.equal(second!.startsOn, "2027-04-19");
  assert.equal(termEndFrom("2027-01-11", 1), "2027-01-15");
  assert.equal(weekStartOf("2027-01-13", 2), "2027-01-18");
  assert.equal(weekNumberOf("2027-01-11", "2027-02-15"), 6);
});

test("lessonPlan fills the five steps from the objective and command word", () => {
  const plan = lessonPlan({
    subjectName: "Biology",
    objectiveText: "Describe the structure of a cell",
    topicName: "Cells",
    commandWord: "Describe",
    commandMeaning: "state the points of a topic",
    minutes: 40,
    mode: "learn",
    resource: null,
    checks: 0,
    previousLesson: "Name the organelles",
  });
  assert.deepEqual(plan.steps.map((step) => step.key), ["recall", "learn", "practise", "check", "wrap"]);
  assert.equal(plan.steps.reduce((sum, step) => sum + step.minutes, 0), 40);
  assert.match(plan.steps[1]!.link!.href, /youtube\.com\/results/);
  assert.match(plan.steps[2]!.detail, /state the points of a topic/);
  assert.match(plan.steps[0]!.detail, /Name the organelles/);
  assert.equal(taskFor("Unheard"), taskFor("other"));
});
