import { collect, unique } from "@/lib/data/query";
import { createServerClientInstance } from "@/lib/supabase/server";

export type ErrorTag =
  "ConceptGap" | "CommandWordMisread" | "CalculationSlip" | "IncompleteExplanation" | "TimePressure";

/**
 * What an open mistake is waiting for, decided by mistake_states() in Postgres: a rewritten answer,
 * a parent, another day, or his next question. "done" is resolved.
 */
export type MistakeState = "correct" | "waiting" | "later" | "redo" | "done";

export type Redo = {
  questionId: string;
  prompt: string;
  options: Array<{ letter: string; text: string }>;
  difficulty: "Intro" | "Standard" | "ExamLevel";
  /** True when the bank had nothing new, so a question he has met is asked again. */
  seen: boolean;
};

export type Mistake = {
  id: string;
  objectiveCode: string;
  subjectCode: string;
  errorTag: ErrorTag;
  note: string;
  status: "open" | "resolved";
  createdAt: string;
  state: MistakeState;
  /** Steps cleared, out of STEPS. */
  streak: number;
  /** The day it comes back, when that is not today. */
  nextDueOn: string | null;
  redo: Redo | null;
  /** The learner's rewritten answer: sent, or sent back with a note to improve. */
  correction: string | null;
  parentNote: string | null;
  questionSnapshot: string;
  wrongAnswer: string | null;
  modelAnswer: string | null;
  /** Whether a parent logged it at the marking desk or the learner added it from a checkpoint. */
  source: "marking" | "student";
};

type MistakeRow = {
  id: string;
  objective_id: string | null;
  error_category: ErrorTag;
  question_snapshot: string;
  student_reflection: string | null;
  resolved: boolean | null;
  created_at: string;
  question_template_id: string | null;
  source: string | null;
  streak: number;
  next_due_on: string | null;
  parent_note: string | null;
  student_wrong_answer: string | null;
  correct_model_answer: string | null;
};

type StateRow = {
  mistake_id: string;
  state: "correct" | "waiting" | "later" | "redo";
  question_id: string | null;
  prompt: string | null;
  options: unknown;
  difficulty: Redo["difficulty"] | null;
  seen: boolean | null;
};

function optionList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((option) =>
    option && typeof option === "object" && "letter" in option
      ? [{ letter: String((option as { letter: unknown }).letter), text: String((option as { text?: unknown }).text ?? "") }]
      : [],
  );
}

/**
 * The learner's notebook. Mistake rows carry an objective, the objective's topic
 * carries the syllabus version, and the version carries the subject, so the
 * three lookups are folded into one small map instead of a deep embed.
 */
export async function getMistakes(learnerId: string): Promise<Mistake[]> {
  if (!learnerId) return [];

  const supabase = await createServerClientInstance();
  const { data: rows } = await supabase
    .from("mistake_notebook")
    .select("id, objective_id, error_category, question_snapshot, student_reflection, resolved, created_at, question_template_id, source, streak, next_due_on, parent_note, student_wrong_answer, correct_model_answer")
    .eq("student_id", learnerId)
    .order("created_at", { ascending: false });

  if (!rows?.length) return [];

  const objectiveIds = unique(
    rows.map((row) => row.objective_id).filter((id): id is string => Boolean(id)),
  );

  const { data: objectives } = objectiveIds.length
    ? await supabase.from("learning_objectives").select("id, objective_code, topic_id").in("id", objectiveIds)
    : { data: [] as { id: string; objective_code: string; topic_id: string }[] };

  const topicIds = unique((objectives ?? []).map((objective) => objective.topic_id));
  const { data: topics } = topicIds.length
    ? await supabase.from("topics").select("id, syllabus_version_id").in("id", topicIds)
    : { data: [] as { id: string; syllabus_version_id: string }[] };

  const versionIds = unique((topics ?? []).map((topic) => topic.syllabus_version_id));
  const { data: versions } = versionIds.length
    ? await supabase.from("syllabus_versions").select("id, subject_id").in("id", versionIds)
    : { data: [] as { id: string; subject_id: string }[] };

  const subjectIds = unique((versions ?? []).map((version) => version.subject_id));
  const { data: subjects } = subjectIds.length
    ? await supabase.from("subjects").select("id, subject_code").in("id", subjectIds)
    : { data: [] as { id: string; subject_code: string }[] };

  const { data: states, error: stateError } = rows.some((row) => !row.resolved)
    ? await supabase.rpc("mistake_states", { p_student: learnerId })
    : { data: [], error: null };
  if (stateError) throw new Error(`The mistake notebook could not be read: ${stateError.message}`);
  const stateById = new Map(((states ?? []) as StateRow[]).map((row) => [row.mistake_id, row]));

  // A marked multiple-choice answer is stored as its letter; show the words he picked.
  const letters = (rows as MistakeRow[]).filter((row) => row.question_template_id && /^[A-D]$/.test(row.student_wrong_answer ?? ""));
  const originals = await collect(unique(letters.map((row) => row.question_template_id!)), async (batch) => {
    const { data } = await supabase.from("learner_questions").select("id, options_schema").in("id", batch);
    return data ?? [];
  });
  const optionsById = new Map(originals.map((question) => [question.id as string, optionList(question.options_schema)]));

  const subjectById = new Map((subjects ?? []).map((subject) => [subject.id, subject.subject_code]));
  const versionById = new Map((versions ?? []).map((version) => [version.id, version]));
  const topicById = new Map((topics ?? []).map((topic) => [topic.id, topic]));
  const objectiveById = new Map((objectives ?? []).map((objective) => [objective.id, objective]));

  return (rows as MistakeRow[]).map((row) => {
    const objective = row.objective_id ? objectiveById.get(row.objective_id) : undefined;
    const topic = objective ? topicById.get(objective.topic_id) : undefined;
    const version = topic ? versionById.get(topic.syllabus_version_id) : undefined;
    const subjectCode = version ? (subjectById.get(version.subject_id) ?? "") : "";
    const state = stateById.get(row.id);

    return {
      id: row.id,
      objectiveCode: objective?.objective_code ?? "Unassigned",
      subjectCode,
      errorTag: row.error_category,
      note: row.student_reflection || row.question_snapshot,
      status: row.resolved ? "resolved" : "open",
      createdAt: row.created_at,
      state: row.resolved ? "done" : (state?.state ?? "later"),
      streak: row.streak,
      nextDueOn: row.next_due_on,
      redo:
        state?.state === "redo" && state.question_id
          ? {
              questionId: state.question_id,
              prompt: state.prompt ?? "",
              options: optionList(state.options),
              difficulty: state.difficulty ?? "Standard",
              seen: Boolean(state.seen),
            }
          : null,
      correction: row.student_reflection,
      parentNote: row.parent_note,
      questionSnapshot: row.question_snapshot,
      wrongAnswer:
        (row.question_template_id
          ? optionsById.get(row.question_template_id)?.find((option) => option.letter === row.student_wrong_answer)?.text
          : null) ?? (row.student_wrong_answer?.trim() || null),
      modelAnswer: row.correct_model_answer?.trim() || null,
      source: row.source === "student" ? "student" : "marking",
    };
  });
}

export type RedoResult = {
  ok: true;
  resolved: boolean;
  awaitingParent: boolean;
  correct: boolean;
  correctOption: string | null;
  explanation: string;
  streak: number;
  nextDueOn: string | null;
};

/**
 * One go at a mistake through resolve_mistake(): the answer to its next question, or a rewritten
 * answer that waits for a parent. The function, not this code, decides what counts.
 */
export async function resolveMistake(
  mistakeId: string,
  attempt: { questionId?: string; option?: string; correction?: string },
): Promise<RedoResult | { ok: false; error: string }> {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase.rpc("resolve_mistake", {
    p_mistake_id: mistakeId,
    p_option: attempt.option ?? null,
    p_correction: attempt.correction ?? null,
    p_question_id: attempt.questionId ?? null,
  });
  if (error) return { ok: false, error: error.message };
  const row = (
    data as Array<{
      resolved: boolean; awaiting_parent: boolean; correct: boolean | null; correct_option: string | null;
      explanation: string | null; streak: number; next_due_on: string | null;
    }>
  )?.[0];
  return {
    ok: true,
    resolved: Boolean(row?.resolved),
    awaitingParent: Boolean(row?.awaiting_parent),
    correct: Boolean(row?.correct),
    correctOption: row?.correct_option ?? null,
    explanation: row?.explanation ?? "",
    streak: row?.streak ?? 0,
    nextDueOn: row?.next_due_on ?? null,
  };
}

/** A guardian accepts a rewritten answer, or sends it back with what is still missing. */
export async function reviewCorrection(mistakeId: string, accept: boolean, note?: string) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase.rpc("review_correction", {
    p_mistake_id: mistakeId,
    p_accept: accept,
    p_note: note ?? null,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, resolved: Boolean((data as Array<{ resolved: boolean }>)?.[0]?.resolved) };
}

/** Why he slipped on a quick check. The entry itself was written when the wrong answer was marked. */
export async function setMistakeReason(questionId: string, errorTag: ErrorTag) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase.rpc("set_mistake_reason", { p_question_id: questionId, p_category: errorTag });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

/** A guardian changes the reason on a notebook entry; the learner's own pick is only a first guess. */
export async function recategoriseMistake(mistakeId: string, errorTag: ErrorTag) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase
    .from("mistake_notebook")
    .update({ error_category: errorTag })
    .eq("id", mistakeId)
    .select("id");
  if (error) return { ok: false as const, error: error.message };
  return data?.length ? { ok: true as const } : { ok: false as const, error: "That mistake is not in this household." };
}

function chosenAnswer(options: Array<{ letter: string; text: string }>, option: string) {
  const chosen = options.find((entry) => entry.letter === option);
  return {
    text: chosen?.text ?? "",
    snapshot: `you chose ${option}${chosen?.text ? `: ${chosen.text}` : ""}`,
  };
}

/**
 * "Add to my notebook" from a trivia checkpoint. Trivia is not syllabus content, so the entry has
 * no objective and no question to retry: it closes when the learner writes the answer and a
 * parent accepts it.
 */
export async function addTriviaMistake(
  learnerId: string,
  input: { questionId: string; option: string; errorTag: ErrorTag },
) {
  const supabase = await createServerClientInstance();
  const { data: question } = await supabase
    .from("learner_trivia_questions")
    .select("id, prompt, options")
    .eq("id", input.questionId)
    .maybeSingle();

  if (!question) return { ok: false as const, error: "That checkpoint is not available." };

  const chosen = chosenAnswer(optionList(question.options), input.option);
  const { error } = await supabase.from("mistake_notebook").insert({
    student_id: learnerId,
    error_category: input.errorTag,
    question_snapshot: `${question.prompt} - ${chosen.snapshot}`,
    student_wrong_answer: chosen.text || input.option,
    correct_model_answer: "",
    source: "student",
  });

  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

/** Open mistakes per objective, for choosing what the next paper goes back over. */
export async function openMistakesByObjective(learnerId: string): Promise<Map<string, number>> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase.from("mistake_notebook").select("objective_id").eq("student_id", learnerId).not("resolved", "is", true);
  const counts = new Map<string, number>();
  for (const row of data ?? []) if (row.objective_id) counts.set(row.objective_id, (counts.get(row.objective_id) ?? 0) + 1);
  return counts;
}

/** Mistakes he can do something about today. */
export function countReady(mistakes: Mistake[]) {
  return mistakes.filter((mistake) => mistake.state === "redo" || mistake.state === "correct").length;
}

export function countOpen(mistakes: Mistake[]) {
  return mistakes.filter((mistake) => mistake.status === "open").length;
}

export function countByTag(mistakes: Mistake[]) {
  const counts = new Map<ErrorTag, number>();
  for (const mistake of mistakes) {
    counts.set(mistake.errorTag, (counts.get(mistake.errorTag) ?? 0) + 1);
  }
  return counts;
}
