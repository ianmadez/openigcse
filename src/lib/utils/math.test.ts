import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

import { escapeBlocks, mathPreview, keepLines, normaliseMath } from "./math";

describe("normaliseMath", () => {
  const cases: Array<[string, string]> = [
    ["Work out $\\frac{2}{3} \\div \\frac{4}{9}$.", "Work out $\\frac{2}{3} \\div \\frac{4}{9}$."],
    ["Work out 5 + 3 \\times (6 - 2).", "Work out $5 + 3 \\times (6 - 2)$."],
    ["Work out \\frac{2}{3} \\div \\frac{4}{9}.", "Work out $\\frac{2}{3} \\div \\frac{4}{9}$."],
    ["Eat a \\frac{1}{2} share", "Eat a $\\frac{1}{2}$ share"],
    ["Solve \\(x^2 = 9\\) now", "Solve $x^2 = 9$ now"],
    ["There are 10^3 metres", "There are $10^3$ metres"],
    ["It costs $5 and sells for $8 today", "It costs \\$5 and sells for \\$8 today"],
    ["Between $5-$10", "Between \\$5-\\$10"],
    ["Pay $20, then solve $x + 1 = 3$", "Pay \\$20, then solve $x + 1 = 3$"],
    ["Speed is $5\\text{ m/s}$ and $30\\%$", "Speed is $5\\text{ m/s}$ and $30\\%$"],
    ["Save to C:\\temp and use `a^2`", "Save to C:\\temp and use `a^2`"],
    ["A plain sentence (with 3 parts) - done.", "A plain sentence (with 3 parts) - done."],
  ];
  for (const [input, expected] of cases) {
    test(input, () => {
      assert.equal(normaliseMath(input), expected);
      assert.equal(normaliseMath(expected), expected, "running it twice changes nothing");
    });
  }
});

test("a preview keeps whole sums and never cuts one in half", () => {
  assert.equal(mathPreview("**Work out**\n\n$\\frac{2}{3}$ of 9."), "Work out $\\frac{2}{3}$ of 9.");
  assert.equal(mathPreview("Work out the value of $\\frac{2}{3} \\div \\frac{4}{9}$", 30), "Work out the value of...");
  assert.equal(mathPreview("one two three four", 12), "one two...");
});

test("an answer that looks like a list marker stays as typed", () => {
  assert.equal(escapeBlocks("16."), "16\\.");
  assert.equal(escapeBlocks("- 5"), "\\- 5");
  assert.equal(escapeBlocks("-5"), "-5");
});

test("no screen shows question text without drawing its maths", () => {
  const raw = />[^<>]*\{[\w.!?]*\b(?:prompt|preview|explanation|modelAnswer|markScheme|questionSnapshot|option\.text)\}/;
  const drawn = /<Math(?:Text|Markdown)[^>]*>\{[^{}]*\}/g;
  const offenders = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .flatMap((file) =>
      readFileSync(join("src", file), "utf8")
        .split("\n")
        .flatMap((line, index) => (raw.test(line.replace(drawn, "")) ? [`${file}:${index + 1}`] : [])),
    );
  assert.deepEqual(offenders, [], "wrap these in <MathText>");
});

test("code and data keep their lines and their indents", () => {
  assert.equal(keepLines("Run it.\n\nFOR Day\n  IF x\nNEXT"), "Run it.\n\nFOR Day\\\n\u00a0\u00a0IF x\\\nNEXT");
  assert.equal(keepLines("1 unit: 5\n2 units: 7"), "1 unit: 5\\\n2 units: 7");
});

test("lists, tables and set-out sums are left to Markdown", () => {
  for (const text of ["- a\n- b\n  more", "1. a\n2. b", "| a |\n| - |", "$$\nx = 1\n$$", "one line"]) assert.equal(keepLines(text), text);
});

test("letters multiplied together are maths, words between prices are money", () => {
  for (const text of ["so the answer is $4ab$.", "is $5p(3pq + 2q - 1)$", "$6x$, and $6(2x^2 - 3xy)$ are"]) assert.equal(normaliseMath(text), text);
  assert.equal(normaliseMath("from $5 per kg to $7"), "from \\$5 per kg to \\$7");
});
