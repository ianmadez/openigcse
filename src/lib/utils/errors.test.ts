import assert from "node:assert/strict";
import { test } from "node:test";

import { needsReport, reportFrom } from "./errors";

test("errors nobody at home can fix offer a report", () => {
  for (const message of [
    'Line 2: Unknown difficulty "1". Use Intro, Standard or Exam level.',
    'new row violates row-level security policy for table "assessment_responses"',
    'duplicate key value violates unique constraint "x"',
    "Could not find the 'x' column of 'y' in the schema cache",
    "Invalid uuid",
    "Expected string, received number",
    "That is not a plan item id.",
    "That report could not be read.",
    "Some answers were not saved.",
    "Nothing was deleted.",
    "Something nobody has seen before",
  ]) assert.equal(needsReport(message), true, message);
});

test("errors that say what to do stay plain", () => {
  for (const message of [
    "Pick a date and save before scheduling.",
    "That date has passed. Choose today or later.",
    "Unlock the parent area first.",
    "That PIN does not match. 3 attempts left before a 10 minute lock.",
    "Too many attempts. Try again in 5 minutes.",
    "The server could not be reached.",
    "Files can be up to 15 MB.",
    "The question was not saved. Sign in as the guardian and try again.",
    "A block needs at least 15 minutes.",
    "The end has to come after the start.",
    "You already asked. Waiting for an answer.",
    "That file is empty.",
    "PIN must be 4 to 6 digits.",
  ]) assert.equal(needsReport(message), false, message);
});

test("the report arrives written and inside the form's limits", () => {
  const report = reportFrom({ message: "x".repeat(300), page: "/parent", context: "y".repeat(9000) });
  assert.equal(report.summary.length, 140);
  assert.equal(report.details.length, 4000);
  assert.match(report.details, /^This message came up on \/parent:/);
});
