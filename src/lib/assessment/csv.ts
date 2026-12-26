/**
 * Question bank CSV import (and the template it reads). One row is one question, tagged to an
 * objective by its syllabus code. Rows are checked with the same `questionInputSchema` and
 * `toQuestionRow` the editor uses, so an imported question is exactly as markable as a typed one.
 */

import { csvRecords, toCsv } from "@/lib/utils/csv";
import {
  DIFFICULTIES,
  OPTION_LETTERS,
  QUESTION_KINDS,
  TIERS,
  questionInputSchema,
  type QuestionInput,
  type QuestionKind,
} from "@/lib/assessment/question";

export const QUESTION_CSV_HEADERS = [
  "subject",
  "objective",
  "objective_text",
  "kind",
  "prompt",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "correct",
  "model_answer",
  "mark_scheme",
  "marks",
  "tier",
  "difficulty",
  "parts",
] as const;

export const QUESTION_CSV_LIMIT = 500;

export type CsvObjective = { id: string; code: string; subjectCode: string; title: string };

const KIND_ALIASES: Record<string, QuestionKind> = {
  mcq: "MCQ",
  multiple_choice: "MCQ",
  multiplechoice: "MCQ",
  choice: "MCQ",
  short: "ShortAnswer",
  short_answer: "ShortAnswer",
  shortanswer: "ShortAnswer",
  structured: "Structured",
  calculation: "CalculationTemplate",
  calc: "CalculationTemplate",
  calculationtemplate: "CalculationTemplate",
};

function kindOf(value: string, hasOptions: boolean): QuestionKind | null {
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!key) return hasOptions ? "MCQ" : "ShortAnswer";
  const exact = QUESTION_KINDS.find((kind) => kind.toLowerCase() === key);
  return KIND_ALIASES[key] ?? KIND_ALIASES[key.replace(/_/g, "")] ?? exact ?? null;
}

function pick<T extends string>(value: string, allowed: readonly T[], fallback: T): T | null {
  if (!value.trim()) return fallback;
  const key = value.trim().toLowerCase().replace(/[\s_-]+/g, "");
  return allowed.find((item) => item.toLowerCase().replace(/[\s_-]+/g, "") === key) ?? null;
}

/** The columns before the options, which assistants do get right: subject to prompt. */
const LEADING = 5;
const isLetter = (cell: string) => /^[A-D]$/i.test(cell);

/**
 * Assistants miscount empty cells, and every value after the extra comma then lands in the wrong
 * column ("Unknown difficulty 1"). The end of a row is recognisable whatever its length: a whole
 * number of marks, then the tier, then the difficulty. What lies between the prompt and the marks
 * is put back in order from there. A row that already reads correctly is left alone.
 */
function realign(values: Record<string, string>, cells: string[]): Record<string, string> {
  if (Object.keys(values).join() !== QUESTION_CSV_HEADERS.join()) return values;
  const tail = (at: number) =>
    /^\d{1,2}$/.test(cells[at] ?? "") && Boolean(cells[at + 1] && pick(cells[at + 1]!, TIERS, "Both")) && Boolean(cells[at + 2] && pick(cells[at + 2]!, DIFFICULTIES, "Standard"));
  const choice = kindOf(values.kind ?? "", false) === "MCQ";
  const inPlace = tail(QUESTION_CSV_HEADERS.indexOf("marks")) && (!choice || isLetter(values.correct ?? ""));
  if (inPlace) return values;

  let marks = cells.length - 3;
  while (marks >= LEADING && !tail(marks)) marks -= 1;
  if (marks < LEADING) return values;

  const middle = cells.slice(LEADING, marks).filter(Boolean);
  let options: string[] = [];
  let correct = "";
  let answers = middle;
  if (choice) {
    // The key follows the options: the first lone letter with at least two options before it.
    const key = middle.findIndex((cell, index) => index >= 2 && isLetter(cell) && !(isLetter(middle[index + 1] ?? "") && index < 4));
    if (key < 0 || key > 4) return values;
    options = middle.slice(0, key);
    correct = middle[key]!;
    answers = middle.slice(key + 1);
  }
  if (choice && answers.length > 2) return values;
  const modelAnswer = choice ? answers[0] ?? "" : answers.slice(0, -1).join(", ") || answers[0] || "";
  const markScheme = choice ? answers[1] ?? "" : answers.length > 1 ? answers[answers.length - 1]! : "";

  return {
    ...values,
    option_a: options[0] ?? "",
    option_b: options[1] ?? "",
    option_c: options[2] ?? "",
    option_d: options[3] ?? "",
    correct,
    model_answer: modelAnswer,
    mark_scheme: markScheme,
    marks: cells[marks]!,
    tier: cells[marks + 1]!,
    difficulty: cells[marks + 2]!,
    parts: cells.slice(marks + 3).find(Boolean) ?? "",
  };
}

/** Some replies write the parts into the prompt as well; they belong to the parts column only. */
function withoutParts(prompt: string) {
  if (!prompt.includes("||")) return prompt;
  const start = prompt.search(/(?:^|\s)\(?a\)\s/i);
  return start > 0 ? prompt.slice(0, start).trim() : prompt;
}

/** "a) Name the organ [1] || b) Explain its role [3]" into structured parts. */
export function parseParts(value: string) {
  return value
    .split("||")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk, index) => {
      const marks = /\[(\d{1,2})\]\s*$/.exec(chunk);
      const withoutMarks = marks ? chunk.slice(0, marks.index).trim() : chunk;
      const label = /^\(?([a-z]{1,3}|[ivx]{1,4}|\d{1,2})[).:]\s*/i.exec(withoutMarks);
      return {
        label: label ? label[1]!.toLowerCase() : String.fromCharCode(97 + index),
        prompt: label ? withoutMarks.slice(label[0].length).trim() : withoutMarks,
        marks: marks ? Math.max(1, Number(marks[1])) : 1,
      };
    });
}

export type CsvImportResult = {
  questions: Array<{ line: number; input: QuestionInput }>;
  skipped: number;
  errors: Array<{ line: number; message: string }>;
};

/**
 * Reads a CSV into editor inputs. Rows with no prompt are skipped quietly, which is what lets a
 * parent fill in only some rows of the pre-filled template.
 */
export function questionsFromCsv(text: string, objectives: CsvObjective[]): CsvImportResult {
  const records = csvRecords(text, ["objective", "prompt"]);
  const result: CsvImportResult = { questions: [], skipped: 0, errors: [] };

  if (records.length === 0) {
    result.errors.push({ line: 1, message: "The file has no rows under the header." });
    return result;
  }
  if (!("prompt" in records[0]!.values) || !("objective" in records[0]!.values)) {
    result.errors.push({ line: 1, message: "The header needs at least an objective column and a prompt column." });
    return result;
  }

  for (const record of records) {
    const { line } = record;
    const values = realign(record.values, record.cells);
    if (!values.prompt) {
      result.skipped += 1;
      continue;
    }
    if (result.questions.length >= QUESTION_CSV_LIMIT) {
      result.errors.push({ line, message: `Only ${QUESTION_CSV_LIMIT} questions import at a time; split the file.` });
      break;
    }

    const fail = (message: string) => result.errors.push({ line, message });

    const code = (values.objective ?? "").trim();
    const subject = (values.subject ?? "").trim();
    const matches = objectives.filter(
      (objective) => objective.code.toLowerCase() === code.toLowerCase() && (!subject || objective.subjectCode === subject),
    );
    if (!code) {
      fail("No objective code.");
      continue;
    }
    if (matches.length === 0) {
      fail(`Objective ${code} is not in an enrolled syllabus${subject ? ` for ${subject}` : ""}.`);
      continue;
    }
    if (matches.length > 1) {
      fail(`Objective ${code} is in more than one subject; fill in the subject column.`);
      continue;
    }

    const options = OPTION_LETTERS.flatMap((letter) => {
      const text = values[`option_${letter.toLowerCase()}`] ?? "";
      return text ? [{ letter, text }] : [];
    });
    const kind = kindOf(values.kind ?? "", options.length > 0);
    if (!kind) {
      fail(`Unknown kind "${values.kind}". Use MCQ, Short answer, Structured or Calculation.`);
      continue;
    }
    const tier = pick(values.tier ?? "", TIERS, "Both");
    if (!tier) {
      fail(`Unknown tier "${values.tier}". Use Core, Extended or Both.`);
      continue;
    }
    const difficulty = pick(values.difficulty ?? "", DIFFICULTIES, "Standard");
    if (!difficulty) {
      fail(`Unknown difficulty "${values.difficulty}". Use Intro, Standard or Exam level.`);
      continue;
    }
    const marks = values.marks ? Number(values.marks) : 1;
    if (!Number.isInteger(marks) || marks < 1 || marks > 50) {
      fail("Marks must be a whole number from 1 to 50.");
      continue;
    }
    const correct = (values.correct ?? "").trim().toUpperCase();

    const parsed = questionInputSchema.safeParse({
      kind,
      objectiveId: matches[0]!.id,
      assessmentObjectiveId: null,
      tier,
      difficulty,
      prompt: kind === "Structured" ? withoutParts(values.prompt) : values.prompt,
      options: kind === "MCQ" ? options : [],
      correctOption: kind === "MCQ" && (OPTION_LETTERS as readonly string[]).includes(correct) ? correct : null,
      parts: kind === "Structured" ? parseParts(values.parts ?? "") : [],
      marks,
      modelAnswer: values.model_answer ?? "",
      markScheme: values.mark_scheme ?? "",
      imagePaths: [],
    });
    if (!parsed.success) {
      fail(parsed.error.issues[0]?.message ?? "The row does not make a question.");
      continue;
    }
    result.questions.push({ line, input: parsed.data });
  }

  return result;
}

/**
 * The template: the header, then one empty row per enrolled objective with its code and wording
 * filled in, so a parent (or anyone helping) writes questions against the real syllabus.
 */
export function questionTemplateCsv(objectives: Array<CsvObjective & { text?: string }>) {
  const rows: string[][] = [[...QUESTION_CSV_HEADERS]];
  for (const objective of objectives) {
    rows.push([objective.subjectCode, objective.code, objective.text ?? objective.title, "", "", "", "", "", "", "", "", "", "", "", "", ""]);
  }
  return toCsv(rows);
}
