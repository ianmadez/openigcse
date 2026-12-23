import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCsv, toCsv } from "../utils/csv";
import { formatDmy, parseDmy } from "../utils/dmy";
import { naturalCompare } from "../utils/natural";
import { checkpointsFromCsv, youtubeIdFrom, youtubeStartFrom } from "../trivia/module";
import { csvRecords } from "../utils/csv";
import { parseParts, questionTemplateCsv, questionsFromCsv } from "./csv";

const ID = "11111111-1111-4111-8111-111111111111";
const objectives = [
  { id: ID, code: "1.1", subjectCode: "0610", title: "Cells" },
  { id: "22222222-2222-4222-8222-222222222222", code: "2.1", subjectCode: "0610", title: "Enzymes" },
];

test("parseCsv handles quotes, commas, line breaks, CRLF, a BOM and an AI code fence", () => {
  const rows = parseCsv('﻿```csv\r\na,b\r\n"x, y","say ""hi""\nthere"\r\n```\r\n');
  assert.deepEqual(rows, [["a", "b"], ["x, y", 'say "hi"\nthere']]);
  assert.deepEqual(parseCsv("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv(toCsv([["a,b", 'q"']])), [["a,b", 'q"']]);
});

test("questionsFromCsv reads MCQ, short answer and structured rows and reports bad ones by line", () => {
  const csv = [
    "subject,objective,kind,prompt,option_a,option_b,correct,model_answer,mark_scheme,marks,parts",
    "0610,1.1,MCQ,What is a cell?,A unit,A tissue,a,,,1,",
    "0610,2.1,Short answer,Define enzyme,,,,A biological catalyst,catalyst;protein,2,",
    "0610,2.1,structured,Enzymes,,,,,point one,4,a) Name one [1] || b) Explain [3]",
    "0610,9.9,MCQ,Nope,A,B,A,,,1,",
    "0610,1.1,,,,,,,,,",
  ].join("\n");
  const result = questionsFromCsv(csv, objectives);
  assert.equal(result.questions.length, 3);
  assert.equal(result.questions[0]!.input.correctOption, "A");
  assert.equal(result.questions[1]!.input.kind, "ShortAnswer");
  assert.deepEqual(result.questions[2]!.input.parts.map((part) => [part.label, part.marks]), [["a", 1], ["b", 3]]);
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.errors.map((error) => error.line), [5]);
});

test("the template carries one row per objective", () => {
  const rows = parseCsv(questionTemplateCsv(objectives));
  assert.equal(rows.length, 3);
  assert.equal(rows[1]![1], "1.1");
  assert.deepEqual(parseParts("(i) One [2]"), [{ label: "i", prompt: "One", marks: 2 }]);
});

test("youtube links of every shape give the id", () => {
  for (const link of [
    "https://www.youtube.com/watch?v=aircAruvnKk&t=30s",
    "youtu.be/aircAruvnKk?si=x",
    "https://m.youtube.com/shorts/aircAruvnKk",
    "https://www.youtube.com/embed/aircAruvnKk",
    "aircAruvnKk",
  ]) {
    assert.equal(youtubeIdFrom(link), "aircAruvnKk", link);
  }
  assert.equal(youtubeIdFrom("https://example.com/watch?v=aircAruvnKk"), null);
  assert.equal(youtubeStartFrom("https://youtu.be/x?t=1m35s"), 95);
});

test("checkpoints import from CSV", () => {
  const { rows, errors } = checkpointsFromCsv(csvRecords("at,question,a,b,correct\n2:35,Q one,X,Y,B\nnope,Q two,X,Y,A\n1:00,Q three,X,,B"));
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.correct, "B");
  assert.deepEqual(errors.map((error) => error.line), [3, 4]);
});

test("dates read and write as DD/MM/YYYY", () => {
  assert.equal(formatDmy("2027-03-09"), "09/03/2027");
  assert.equal(parseDmy("9/3/2027"), "2027-03-09");
  assert.equal(parseDmy("09032027"), "2027-03-09");
  assert.equal(parseDmy("31/02/2027"), null);
});

test("codes sort the way people read them", () => {
  assert.deepEqual(["10.2", "1.10", "1.2", "2.1"].sort(naturalCompare), ["1.2", "1.10", "2.1", "10.2"]);
});

test("a whole pasted reply works: chat before and after, and a code fence inside an answer", () => {
  const reply = [
    'Here are your "questions", as asked:',
    "",
    "```csv",
    "subject,objective,prompt,kind,model_answer,mark_scheme,marks",
    '0455,X1,"Write a loop, please",Short answer,"Use this:',
    "```",
    "FOR i = 1 TO 3",
    "```",
    'done",loop; range,2',
    "0455,NOPE,Bad row,Short answer,x,x,1",
    "```",
    "Every answer was checked, twice, by hand, for you, and it is all correct, promise.",
  ].join("\n");
  const result = questionsFromCsv(reply, [{ id: "00000000-0000-4000-8000-000000000001", code: "X1", subjectCode: "0455", title: "X" }]);
  assert.equal(result.questions.length, 1);
  assert.match(result.questions[0]!.input.modelAnswer, /FOR i = 1 TO 3/);
  assert.equal(result.errors.length, 1);
  assert.equal(result.skipped, 0);
});
