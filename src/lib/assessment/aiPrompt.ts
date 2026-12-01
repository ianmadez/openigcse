/**
 * Prompts a parent copies into Claude or ChatGPT so the assistant writes the CSV this app imports.
 * Each prompt is built from where the parent is standing (the subject, topic or objectives in view,
 * or the video being edited), so the questions are tied to the real syllabus codes. The app never
 * sends anything to an AI service itself; the parent stays in charge of what comes back.
 */

import { QUESTION_CSV_HEADERS } from "@/lib/assessment/csv";

export type PromptObjective = { subjectCode: string; code: string; text: string };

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
    "- Multiple choice: fill option_a to option_d, put the correct letter (A, B, C or D) in correct, and make the wrong options plausible.",
    "- Short answer and calculation: fill model_answer with the full answer (working and units for calculations) and mark_scheme with one marking point per mark, separated by semicolons.",
    "- Structured: put the parts in the parts column like: a) Name the organ [1] || b) Explain its role [3]. Give each part's marks in square brackets and fill mark_scheme.",
    "- marks: a whole number. tier: Core, Extended or Both. difficulty: Intro, Standard or Exam level.",
    "- Maths: write expressions in LaTeX between $ signs, like $x^2 + 3x$.",
    "- Copy the subject and objective codes exactly as given. Leave objective_text as given or empty.",
    "- If you are not sure a fact is right, leave that question out rather than guess.",
    "",
    "Output only a CSV file, in one code block, with exactly this header row:",
    QUESTION_CSV_HEADERS.join(","),
    "Wrap any value that contains a comma, a quote or a line break in double quotes, and double any quote inside it.",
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
  ].join("\n");
}
