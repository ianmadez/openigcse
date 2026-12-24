import assert from "node:assert/strict";
import { test } from "node:test";

import { questionsOfTheDay } from "./rotate";

const bank = ["a", "b", "c"].map((id) => ({ id, objectiveCode: "X" }));

test("each day asks a different question until every one has been asked", () => {
  const asked = ["2026-12-24", "2026-12-25", "2026-12-26"].map((day) => questionsOfTheDay(bank, day).get("X")!.id);
  assert.equal(new Set(asked).size, 3);
  assert.equal(questionsOfTheDay(bank, "2026-12-24").get("X")!.id, asked[0]);
});

test("a lesson with one question asks that one, and none gives none", () => {
  assert.equal(questionsOfTheDay(bank.slice(0, 1), "2026-12-25").get("X")!.id, "a");
  assert.equal(questionsOfTheDay(bank, "2026-12-25").get("Y"), undefined);
});
