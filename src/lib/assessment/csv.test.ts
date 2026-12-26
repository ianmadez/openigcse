import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCsv, toCsv } from "../utils/csv";
import { formatDmy, parseDmy } from "../utils/dmy";
import { naturalCompare } from "../utils/natural";
import { checkpointsFromCsv, youtubeIdFrom, youtubeStartFrom } from "../trivia/module";
import { csvRecords } from "../utils/csv";
import { questionPrompt, triviaPrompt } from "./aiPrompt";
import { parseParts, QUESTION_CSV_HEADERS, questionTemplateCsv, questionsFromCsv } from "./csv";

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

/** A real reply, word for word: every row has empty columns too many. */
const SHIFTED = "subject,objective,objective_text,kind,prompt,option_a,option_b,option_c,option_d,correct,model_answer,mark_scheme,marks,tier,difficulty,parts\n0460,GG-0460-1.1.1,,MCQ,\"A river flows through a valley between two hills. Rain falling on the western slope flows into River A, while rain falling on the eastern slope flows into River B. What determines the boundary between these two drainage basins?\",The confluence of the two rivers,The watershed along the higher ground,The mouth of River A,The deepest part of both river channels,B,,,,,1,Both,Standard,\n0460,GG-0460-1.1.1,,MCQ,\"A small river flows into a larger river. At the point where they meet, the larger river continues downstream. Which feature is found at this meeting point?\",Source,Watershed,Confluence,Mouth,C,,,,,1,Both,Standard,\n0460,GG-0460-1.1.1,,MCQ,\"After heavy rainfall, the water level in a river rises and the water covers more of the channel boundary. Which measurement describes the length of the channel boundary in direct contact with the water?\",Long profile,Wetted perimeter,Watershed,Velocity,B,,,,,1,Both,Standard,\n0460,GG-0460-1.1.1,,Short answer,\"A river channel is approximately rectangular. At one measuring point, its width is 3.2 m, its mean depth is 0.75 m and its mean velocity is 0.5 m/s. Calculate: a) the cross-sectional area of the river [2] b) the discharge of the river [2].\",,,,,,,\"a) Cross-sectional area = width × mean depth = 3.2 × 0.75 = 2.4 m². b) Discharge = cross-sectional area × mean velocity = 2.4 × 0.5 = 1.2 m³/s.\",\"Correct formula for cross-sectional area: width × mean depth; Correct cross-sectional area: 2.4 m²; Correct formula for discharge: cross-sectional area × mean velocity; Correct discharge: 1.2 m³/s with appropriate units.\",4,Both,Standard,\n0460,GG-0460-1.1.1,,Structured,\"A geography learner measures two sections of an unfamiliar river. Section X is upstream of a tributary joining the main river. Section Y is downstream of this meeting point. The measurements are shown below. Section X: width 4 m; mean depth 0.5 m; mean velocity 0.6 m/s. Section Y: width 5 m; mean depth 0.6 m; mean velocity 0.5 m/s. a) Calculate the discharge at Section X. [1] || b) Calculate the discharge at Section Y. [1] || c) Explain why Section Y has a greater discharge despite having a lower mean velocity. [1]\",,,,,,,\"a) Discharge = 4 × 0.5 × 0.6 = 1.2 m³/s. b) Discharge = 5 × 0.6 × 0.5 = 1.5 m³/s. c) Section Y has a greater cross-sectional area (3 m² compared with 2 m²), which more than compensates for its lower velocity, producing a greater discharge.\",Correct discharge at Section X: 1.2 m³/s; Correct discharge at Section Y: 1.5 m³/s; Explains that the greater cross-sectional area at Section Y outweighs its lower mean velocity and produces a greater discharge.,3,Both,Exam level,\"a) Calculate the discharge at Section X [1] || b) Calculate the discharge at Section Y [1] || c) Explain why Section Y has a greater discharge despite having a lower mean velocity [1]\"";

test("a reply with extra empty columns is put back in order", () => {
  const result = questionsFromCsv(SHIFTED, [{ id: "11111111-1111-4111-8111-111111111111", code: "GG-0460-1.1.1", subjectCode: "0460" }] as Parameters<typeof questionsFromCsv>[1]);
  assert.deepEqual(result.errors, []);
  const got = JSON.parse(JSON.stringify(result.questions)) as Array<Record<string, unknown>>;
  assert.equal(got.length, 5);
  const all = got.map((question) => JSON.stringify(question));
  assert.match(all[0]!, /The watershed along the higher ground/);
  assert.match(all[3]!, /Correct formula for cross-sectional area/);
  assert.match(all[4]!, /Calculate the discharge at Section X/);
  assert.doesNotMatch(all[4]!, /\|\|/);
  if (process.env.SHOW) console.log(JSON.stringify(got, null, 1));
});

test("a comma in an unquoted written answer does not shift the tier", () => {
  const csv = [
    QUESTION_CSV_HEADERS.join(","),
    "0610,1.1,,Short answer,State the interval,,,,,,$x\\in(0,8\\}$,Interval endpoints,1,Both,Standard,",
  ].join("\n");
  const result = questionsFromCsv(csv, objectives);
  assert.deepEqual(result.errors, []);
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0]!.input.modelAnswer, "$x\\in(0, 8\\}$");
  assert.equal(result.questions[0]!.input.markScheme, "Interval endpoints");
  assert.equal(result.questions[0]!.input.tier, "Both");
});

test("a row that cannot be put back in order is still refused, never guessed", () => {
  const row = `${QUESTION_CSV_HEADERS.join(",")}\n0460,GG-0460-1.1.1,,MCQ,Which?,One,Two,Three,Four,B,,,,,lots,Both,Standard,`;
  const result = questionsFromCsv(row, [{ id: "11111111-1111-4111-8111-111111111111", code: "GG-0460-1.1.1", subjectCode: "0460" }] as Parameters<typeof questionsFromCsv>[1]);
  assert.equal(result.questions.length, 0);
  assert.equal(result.errors.length, 1);
});

test("the example rows in the prompt have the header's number of columns", () => {
  const prompt = questionPrompt({ subjectName: "Geography", subjectCode: "0460", objectives: [], count: 5 } as unknown as Parameters<typeof questionPrompt>[0]);
  const rows = prompt.split("\n").filter((line) => line.startsWith("0000,"));
  assert.equal(rows.length, 3);
  for (const row of rows) assert.equal(parseCsv(row)[0]!.length, QUESTION_CSV_HEADERS.length, row);
  assert.match(triviaPrompt({ title: "", provider: "", durationMinutes: null, link: "", count: 5 }), /exactly 8 columns/);
});
