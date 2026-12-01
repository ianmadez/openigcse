/**
 * A lesson plan for one objective, written for a learner whose parent is not a teacher.
 *
 * The plan is a fixed, well-worn lesson shape (recall, learn, practise, check, wrap up) filled
 * from the syllabus: the objective's own wording, its command word and the syllabus's meaning
 * of that word, any resource attached to the objective and any checks in the question bank.
 * It adds no subject facts of its own, so nothing here can teach something the syllabus does
 * not say. Pure, so the same plan shows on Today and in the course.
 */

export type LessonMode = "learn" | "review" | "practice";

export type LessonStep = {
  key: "recall" | "learn" | "practise" | "check" | "wrap";
  title: string;
  minutes: number;
  detail: string;
  link?: { label: string; href: string };
};

export type LessonPlanInput = {
  subjectName: string;
  objectiveText: string;
  topicName: string;
  commandWord: string;
  /** The syllabus glossary's meaning of the command word, when the package carries one. */
  commandMeaning: string | null;
  minutes: number;
  mode: LessonMode;
  resource: { title: string; href: string } | null;
  /** Quick checks in the question bank for this objective. */
  checks: number;
  /** The lesson taught just before this one, for the recall warm-up. */
  previousLesson: string | null;
};

export type LessonPlan = { goal: string; steps: LessonStep[] };

/**
 * What to produce for each Cambridge command word. These describe the kind of answer the word
 * asks for, which is study technique, not syllabus content.
 */
const TASKS: Record<string, string> = {
  state: "Write the key fact or facts in one or two short sentences, with no explanation.",
  define: "Write a precise one-sentence definition, then one example of it.",
  identify: "Name or pick out the right items, and say in a few words how you recognised each one.",
  name: "Write the correct names, spelled carefully, as a short list.",
  describe: "Write four to six sentences stating the main features or steps, in a sensible order.",
  outline: "Write the main points as a short numbered list, one line each, without detail.",
  explain: "Write a paragraph that gives the reasons why or how, using 'because' and 'so' to link cause and effect.",
  suggest: "Apply what you know to the new situation and write two or three reasonable possibilities, each with a reason.",
  compare: "Draw a two-column table of similarities and differences, then write two sentences that use 'whereas'.",
  contrast: "List the differences side by side, then sum up the biggest one in a sentence.",
  calculate: "Work through three examples showing every step and the units, then check each answer is sensible.",
  determine: "Work out the answer from the information given, showing the method you used.",
  evaluate: "Give the strengths and the weaknesses, then finish with a judgement and the reason for it.",
  discuss: "Write the points for and against, with evidence for each, then a short conclusion.",
  analyse: "Break the topic into its parts and write how each part affects the others.",
  assess: "Weigh up how important or effective it is, with evidence, and end with a clear judgement.",
  justify: "State your answer, then back it up with two pieces of evidence.",
  predict: "Say what you expect to happen and the reason, then check it against your notes.",
  sketch: "Draw a simple labelled sketch from memory, then check it and correct anything missing.",
  draw: "Draw it neatly with a ruler and pencil, labelled, from memory first and then checked.",
  plot: "Plot the points carefully on graph paper, with labelled axes and units.",
  show: "Set out each step of the reasoning so someone else could follow it to the answer.",
  interpret: "Say what the data or information shows, quoting one or two numbers from it.",
  summarise: "Write the main points in no more than five lines.",
  give: "Write the answer briefly, with no explanation needed.",
  investigate: "Plan how you would find out: what you would change, measure and keep the same.",
  examine: "Look at each part closely and write what it shows and why it matters.",
  develop: "Take an idea and expand it with detail and an example.",
  argue: "Write your position and back it with three reasons and evidence.",
  demonstrate: "Show it working through a worked example with every step written out.",
  classify: "Sort the items into groups and say what each group has in common.",
  list: "Write the items as a short list, nothing more.",
  measure: "Say what instrument you would use, how to read it accurately and the unit.",
  recall: "Write everything you can remember, then check your notes and fill the gaps in a different colour.",
  use: "Apply the method or information to two new examples, showing your working.",
  work: "Work through the problem step by step, showing the working.",
};

const GENERIC_TASK = "Write a short answer to the objective in your own words, then check it against your notes.";

export function taskFor(commandWord: string) {
  const word = commandWord.trim().toLowerCase().split(/\s+/)[0] ?? "";
  return TASKS[word] ?? GENERIC_TASK;
}

function split(total: number) {
  const minutes = Math.max(15, Math.round(total));
  const recall = minutes >= 30 ? 5 : 3;
  const wrap = minutes >= 30 ? 5 : 2;
  const rest = minutes - recall - wrap;
  const learn = Math.round(rest * 0.4);
  const check = Math.round(rest * 0.2);
  return { recall, learn, practise: rest - learn - check, check, wrap };
}

function searchLink(subject: string, objective: string) {
  const words = objective.replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter(Boolean).slice(0, 12).join(" ");
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`IGCSE ${subject} ${words}`)}`;
}

export function lessonPlan(input: LessonPlanInput): LessonPlan {
  const time = split(input.minutes);
  const word = input.commandWord.trim();
  const steps: LessonStep[] = [];

  steps.push({
    key: "recall",
    title: "Warm up",
    minutes: time.recall,
    detail: input.previousLesson
      ? `Without notes, write down three things you remember from last lesson: "${input.previousLesson}".`
      : `Without notes, write down anything you already know about ${input.topicName || "this topic"}. It is fine if it is nothing.`,
  });

  if (input.mode === "learn") {
    steps.push({
      key: "learn",
      title: "Learn it",
      minutes: time.learn,
      detail: input.resource
        ? `Work through "${input.resource.title}". Pause it and make notes in your own words; copying is not learning.`
        : "Watch one short video or read one textbook section on this objective. Make notes in your own words as you go.",
      link: input.resource
        ? { label: input.resource.title, href: input.resource.href }
        : { label: "Find a video on YouTube", href: searchLink(input.subjectName, input.objectiveText) },
    });
  } else {
    steps.push({
      key: "learn",
      title: input.mode === "review" ? "Fix the gaps" : "Refresh it",
      minutes: time.learn,
      detail:
        input.mode === "review"
          ? "Open your mistake notebook for this objective first. Re-read the correction, then reread your notes on it."
          : "Read back over your notes on this objective and underline the two things most likely to come up.",
      link: input.resource ? { label: input.resource.title, href: input.resource.href } : undefined,
    });
  }

  steps.push({
    key: "practise",
    title: word ? `Practise: ${word.toLowerCase()}` : "Practise",
    minutes: time.practise,
    detail: [
      `The syllabus asks you to: "${input.objectiveText}".`,
      input.commandMeaning ? `Cambridge says "${word}" means: ${input.commandMeaning}.` : null,
      taskFor(word),
    ]
      .filter(Boolean)
      .join(" "),
  });

  steps.push({
    key: "check",
    title: "Check yourself",
    minutes: time.check,
    detail:
      input.checks > 0
        ? `Answer the ${input.checks === 1 ? "quick check" : `${input.checks} quick checks`} for this objective in the study block on Today. A wrong answer goes to your notebook so it comes back.`
        : "Close your notes and explain the objective out loud, or to someone at home, in under a minute. Anything you could not say goes on a list to look up.",
  });

  steps.push({
    key: "wrap",
    title: "Wrap up",
    minutes: time.wrap,
    detail: "Press Finish so the lesson counts. If something still feels shaky, press Stuck or add it to your notebook; the review comes back on its own.",
  });

  const goal =
    input.mode === "learn"
      ? `By the end you can ${word ? word.toLowerCase() : "explain"} this without your notes.`
      : input.mode === "review"
        ? "By the end the mistakes on this objective are corrected and understood."
        : "By the end this objective feels secure again.";

  return { goal, steps };
}
