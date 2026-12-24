import assert from "node:assert/strict";
import { test } from "node:test";

import { checkpointKind, checkpointMessage, comesBack, redoMessage, reorder } from "./resolve";

test("says when a mistake comes back", () => {
  assert.equal(comesBack(null, "2026-12-24"), "today");
  assert.equal(comesBack("2026-12-25", "2026-12-24"), "tomorrow");
  assert.equal(comesBack("2026-12-26", "2026-12-24"), "on Saturday");
  assert.equal(comesBack("2027-01-02", "2026-12-24"), "on Sat 2 Jan");
});

test("an answer says how far along he is", () => {
  const today = "2026-12-24";
  assert.equal(redoMessage({ correct: true, resolved: false, streak: 1, nextDueOn: "2026-12-26" }, today), "Correct. 1 of 3 done. A new question on this comes back on Saturday.");
  assert.equal(redoMessage({ correct: false, resolved: false, streak: 0, nextDueOn: "2026-12-25" }, today), "Not this time. A different question on this comes back tomorrow.");
  assert.equal(redoMessage({ correct: true, resolved: true, streak: 3, nextDueOn: null }, today), "Correct. That is 3 out of 3: this one is fixed.");
});

test("a question met before has its answers moved round, the same way for the same seed", () => {
  const options = ["Iron", "Zinc", "Lead", "Tin"].map((text) => ({ text }));
  const orders = new Set(["a", "b", "c", "d", "e", "f"].map((seed) => reorder(options, seed).map((option) => option.text).join()));
  assert.ok(orders.size > 1);
  assert.deepEqual(reorder(options, "a"), reorder(options, "a"));
  assert.deepEqual(reorder(options, "a").map((option) => option.text).sort(), ["Iron", "Lead", "Tin", "Zinc"]);
});

test("answers that point at each other keep their order", () => {
  for (const last of ["All of the above", "Both A and B", "C"]) {
    const options = ["One", "Two", "Three", last].map((text) => ({ text }));
    for (const seed of ["a", "b", "c", "d"]) assert.deepEqual(reorder(options, seed), options);
  }
});

test("checkpoint message names the right answer when wrong", () => {
  assert.equal(checkpointMessage({ correct: true, correctOption: "B" }), "Correct.");
  assert.equal(checkpointMessage({ correct: false, correctOption: "B" }), "Not quite. The answer is B.");
  assert.equal(checkpointMessage({ correct: false, correctOption: null }), "Not quite.");
});

test("a practice task's checkpoint writes Application_Question, everything else recall", () => {
  assert.equal(checkpointKind("practice"), "practice");
  assert.equal(checkpointKind("learn"), "recall");
  assert.equal(checkpointKind("review"), "recall");
});
