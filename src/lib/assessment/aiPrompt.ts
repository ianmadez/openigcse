/**
 * Prompts a parent copies into Claude or ChatGPT so the assistant writes the CSV this app imports.
 * Each prompt is built from where the parent is standing (the subject, topic or objectives in view,
 * or the video being edited), so the questions are tied to the real syllabus codes. The app never
 * sends anything to an AI service itself; the parent stays in charge of what comes back.
 */

import { QUESTION_CSV_HEADERS } from "@/lib/assessment/csv";
import { toCsv } from "@/lib/utils/csv";
import type { PaperAsk, PaperFocus } from "@/lib/planning/paper";

export type PromptObjective = { subjectCode: string; code: string; text: string };

const RULES = [
  "- Multiple choice: fill option_a to option_d, put the correct letter (A, B, C or D) in correct, and make the wrong options plausible mistakes.",
  "- Short answer and calculation: fill model_answer with the full answer (working and units for calculations) and mark_scheme with one marking point per mark, separated by semicolons.",
  "- Structured: put the parts in the parts column like: a) Name the organ [1] || b) Explain its role [3]. Give each part's marks in square brackets, make them add up to marks, and fill model_answer and mark_scheme.",
  "- marks: a whole number. tier: Core, Extended or Both. difficulty: Intro, Standard or Exam level.",
  "- Maths: write expressions in LaTeX between $ signs, like $x^2 + 3x$.",
];
const COLUMNS = QUESTION_CSV_HEADERS.length;

/** One correct row of each kind, built from the header, so the empty columns are shown and not described. */
function exampleRow(cells: Partial<Record<(typeof QUESTION_CSV_HEADERS)[number], string>>) {
  return toCsv([QUESTION_CSV_HEADERS.map((header) => cells[header] ?? "")]).trim();
}
const EXAMPLES = [
  exampleRow({ subject: "0000", objective: "CODE", kind: "MCQ", prompt: "Question text", option_a: "First", option_b: "Second", option_c: "Third", option_d: "Fourth", correct: "B", marks: "1", tier: "Both", difficulty: "Standard" }),
  exampleRow({ subject: "0000", objective: "CODE", kind: "Short answer", prompt: "Question text", model_answer: "The full answer", mark_scheme: "first point; second point", marks: "2", tier: "Both", difficulty: "Standard" }),
  exampleRow({ subject: "0000", objective: "CODE", kind: "Structured", prompt: "The situation only", model_answer: "a) Answer. b) Answer.", mark_scheme: "a) point; b) point; b) point", marks: "3", tier: "Both", difficulty: "Exam level", parts: "a) First part [1] || b) Second part [2]" }),
];

/** Extra empty columns push the marks and difficulty out of place, the commonest fault in a reply. */
const CSV_RULES = [
  "Wrap any value that contains a comma, a quote or a line break in double quotes, and double any quote inside it.",
  `Every row must have exactly ${COLUMNS} columns, the same as the header: ${COLUMNS - 1} separating commas, not counting commas inside quotes. An empty column is still one column, so never add or drop a comma.`,
  "- Multiple choice: after correct come exactly 2 empty columns (model_answer, mark_scheme), then marks.",
  "- Short answer, calculation and structured: after prompt come exactly 5 empty columns (option_a to option_d, correct), then model_answer.",
  "- parts is the last column. It is empty unless the question is structured, and the parts are never repeated in prompt.",
  "The shape of a correct row of each kind (copy the shape, not the words, and leave these rows out):",
  ...EXAMPLES,
  `Before you answer, count the columns of every row. If marks, tier and difficulty are not columns 13, 14 and 15, fix the row.`,
];

/**
 * The prompt for one paper. The app has already decided what to cover, how many questions and how
 * hard, from the learner's own progress; the assistant only writes the questions on the list.
 */
export function paperPrompt(input: {
  subjectCode: string;
  subjectName: string;
  paperLabel: string;
  stage: string | null;
  focus: PaperFocus[];
  asks: PaperAsk[];
  /** Questions the learner already has on these objectives, so none comes back reworded. */
  avoid: string[];
}) {
  const marks = input.asks.reduce((sum, ask) => sum + ask.marks, 0);
  const asked = new Set(input.asks.map((ask) => ask.objectiveCode));

  return [
    `You are an experienced Cambridge IGCSE ${input.subjectName} (${input.subjectCode}) teacher writing a ${input.paperLabel} for a home-educated learner${input.stage ? ` (${input.stage})` : ""}.`,
    "",
    `Write exactly these ${input.asks.length} questions, ${marks} marks in total, in this order:`,
    ...input.asks.map((ask, index) => `${index + 1}. ${ask.objectiveCode}: ${ask.kind}, ${ask.marks} ${ask.marks === 1 ? "mark" : "marks"}, ${ask.difficulty}`),
    "",
    "What those objectives say:",
    ...input.focus.filter((entry) => asked.has(entry.code)).map((entry) => `- ${entry.code}: ${entry.text}`),
    "",
    "Rules:",
    "- Test only what the objective says. Do not use ideas from later in the syllabus.",
    "- Standard means the learner must use the idea, not repeat a definition.",
    "- Exam level means a real Cambridge question: a situation the learner has not seen, data or a scenario to use, and reasoning in more than one step.",
    ...RULES,
    "- Copy the objective codes exactly as given. Leave objective_text empty.",
    "- Work every answer out twice. The parent marks from your answer key.",
    ...(input.avoid.length
      ? ["", "The learner already has these questions, so do not repeat or reword them:", ...input.avoid.map((prompt) => `- ${prompt}`)]
      : []),
    "",
    "Output only a CSV file, in one code block, with exactly this header row:",
    QUESTION_CSV_HEADERS.join(","),
    ...CSV_RULES,
    `The subject column is ${input.subjectCode} on every row.`,
  ].join("\n");
}

export function questionPrompt(input: {
  subjectName: string | null;
  scope: string;
  objectives: PromptObjective[];
  perObjective: number;
  style: "mixed" | "mcq" | "written";
  stage: string | null;
}) {
  const kinds =
    input.style === "mcq"
      ? "Every question is multiple choice (kind MCQ) with four options."
      : input.style === "written"
        ? "Use short answer, structured and calculation questions (kinds Short answer, Structured, Calculation), no multiple choice."
        : "Mix the kinds: about half multiple choice (MCQ), the rest Short answer, Structured or Calculation where the objective suits it.";

  const lines = input.objectives.map((objective) => `${objective.subjectCode},${objective.code},"${objective.text.replace(/"/g, "'")}"`);

  return [
    `You are an experienced Cambridge IGCSE ${input.subjectName ?? ""} teacher writing practice questions for a home-educated learner${input.stage ? ` (${input.stage})` : ""}.`,
    "",
    `Write ${input.perObjective} ${input.perObjective === 1 ? "question" : "questions"} for each syllabus objective listed below (${input.scope}).`,
    kinds,
    "",
    "Rules:",
    "- Test only what the objective says, in the style of Cambridge IGCSE exam questions, and use its command word (State, Describe, Explain, Calculate...).",
    ...RULES,
    "- Copy the subject and objective codes exactly as given. Leave objective_text as given or empty.",
    "- If you are not sure a fact is right, leave that question out rather than guess.",
    "",
    "Output only a CSV file, in one code block, with exactly this header row:",
    QUESTION_CSV_HEADERS.join(","),
    ...CSV_RULES,
    "",
    "Objectives (subject,objective,objective_text):",
    ...lines,
  ].join("\n");
}

export function triviaPrompt(input: { title: string; provider: string; durationMinutes: number | null; link: string; count: number }) {
  return [
    `I am making a quiz for my child to answer while watching the documentary "${input.title || "(title)"}"${input.provider ? ` by ${input.provider}` : ""}${input.durationMinutes ? `, about ${input.durationMinutes} minutes long` : ""}.`,
    `Video: ${input.link || "(link)"}`,
    "",
    `Write ${input.count} multiple-choice checkpoint questions spread evenly through the video, each asked just after the moment it covers.`,
    "",
    "If you cannot watch or read the video's transcript, say so and ask me to paste the transcript (on YouTube: ... under the video, then Show transcript). Do not guess what the video says.",
    "",
    "Rules:",
    "- at is the timestamp in minutes:seconds, like 2:35, and must be inside the video.",
    "- Two to four options in a, b, c, d; correct is the letter of the right one.",
    "- explanation is one sentence the child sees after answering.",
    "- Questions should check understanding, not trivia about the presenter.",
    "",
    "Output only a CSV in one code block, with exactly this header row:",
    "at,question,a,b,c,d,correct,explanation",
    "Wrap any value that contains a comma in double quotes.",
    "Every row must have exactly 8 columns, the same as the header. Leave c or d empty when unused, but keep its comma, and count the columns of every row before you answer.",
  ].join("\n");
}
