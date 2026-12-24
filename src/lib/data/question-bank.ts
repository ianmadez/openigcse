import { naturalCompare } from "@/lib/utils/natural";
import { isTimed, sittingState } from "@/lib/assessment/builder";
import type { QuestionInput, QuestionKind, QuestionRow } from "@/lib/assessment/question";
import { signedUrls } from "@/lib/data/files";
import { describeObjectives, type ObjectiveLabel } from "@/lib/data/objectives";
import { collect } from "@/lib/data/query";
import { createServerClientInstance } from "@/lib/supabase/server";

export type QuestionFilters = {
  subject?: string;
  topic?: string;
  objective?: string;
  tier?: string;
  kind?: string;
  difficulty?: string;
};

export type QuestionSummary = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  marks: number;
  tier: string;
  difficulty: string;
  objective: ObjectiveLabel | null;
  usedIn: number;
  createdAt: string;
};

type Row = {
  id: string;
  question_type: QuestionKind;
  prompt_template: string;
  max_marks: number;
  tier: string;
  difficulty: string | null;
  objective_id: string | null;
  created_at: string;
};

const COLUMNS = "id, question_type, prompt_template, max_marks, tier, difficulty, objective_id, created_at";
/** PostgREST returns at most this many rows a request; a whole subject's bank takes several. */
const ROWS = 1000;
export const QUESTIONS_PER_PAGE = 50;

/** One range of the household's bank, newest first, with the total that match. */
async function questionRows(householdId: string, filters: QuestionFilters, from: number, to: number) {
  const supabase = await createServerClientInstance();
  // Subject and topic live three joins away, so they are only joined when asked for.
  const join = filters.subject || filters.topic ? ", learning_objectives!inner(topics!inner(topic_code, syllabus_versions!inner(subjects!inner(subject_code))))" : "";
  let query = supabase
    .from("question_templates")
    .select(`${COLUMNS}${join}`, { count: "exact" })
    .eq("household_id", householdId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to);

  if (filters.kind) query = query.eq("question_type", filters.kind);
  if (filters.tier) query = query.eq("tier", filters.tier);
  if (filters.difficulty) query = query.eq("difficulty", filters.difficulty);
  if (filters.objective) query = query.eq("objective_id", filters.objective);
  if (filters.subject) query = query.eq("learning_objectives.topics.syllabus_versions.subjects.subject_code", filters.subject);
  if (filters.topic) query = query.eq("learning_objectives.topics.topic_code", filters.topic);

  const { data, count } = await query;
  return { rows: (data ?? []) as unknown as Row[], total: count ?? 0 };
}

async function summarise(rows: Row[]): Promise<QuestionSummary[]> {
  const supabase = await createServerClientInstance();
  const [labels, usage] = await Promise.all([
    describeObjectives(rows.map((row) => row.objective_id ?? "")),
    rows.length <= 100
      ? collect<{ question_template_id: string }>(
          rows.map((row) => row.id),
          async (batch) => (await supabase.from("assessment_items").select("question_template_id").in("question_template_id", batch)).data,
        )
      : everyUse(),
  ]);

  const usedIn = new Map<string, number>();
  for (const item of usage) usedIn.set(item.question_template_id, (usedIn.get(item.question_template_id) ?? 0) + 1);

  return rows.map((row) => ({
    id: row.id,
    kind: row.question_type,
    prompt: row.prompt_template,
    marks: row.max_marks,
    tier: row.tier,
    difficulty: row.difficulty ?? "Standard",
    objective: row.objective_id ? (labels.get(row.objective_id) ?? null) : null,
    usedIn: usedIn.get(row.id) ?? 0,
    createdAt: row.created_at,
  }));
}

/** Every question on any of the household's papers: far fewer rows than the bank, so read whole. */
async function everyUse() {
  const supabase = await createServerClientInstance();
  const out: Array<{ question_template_id: string }> = [];
  for (let from = 0; ; from += ROWS) {
    const { data } = await supabase.from("assessment_items").select("question_template_id").order("id").range(from, from + ROWS - 1);
    out.push(...((data ?? []) as typeof out));
    if ((data ?? []).length < ROWS) return out;
  }
}

/** The whole bank that matches, newest first. The pages after the first are read side by side. */
export async function listQuestions(householdId: string, filters: QuestionFilters = {}): Promise<QuestionSummary[]> {
  const first = await questionRows(householdId, filters, 0, ROWS - 1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(first.total / ROWS) - 1) }, (_, index) =>
      questionRows(householdId, filters, (index + 1) * ROWS, (index + 2) * ROWS - 1),
    ),
  );
  return summarise([first, ...rest].flatMap((page) => page.rows));
}

/** One screenful for the question bank page. Pages count from 1. */
export async function listQuestionPage(householdId: string, filters: QuestionFilters, page: number) {
  const from = (Math.max(1, page) - 1) * QUESTIONS_PER_PAGE;
  const { rows, total } = await questionRows(householdId, filters, from, from + QUESTIONS_PER_PAGE - 1);
  return { questions: await summarise(rows), total };
}

/** The named questions that are still in this household's bank. */
export async function questionsById(householdId: string, ids: string[]): Promise<Map<string, QuestionSummary>> {
  const supabase = await createServerClientInstance();
  const rows = await collect<Row>(
    ids,
    async (batch) => (await supabase.from("question_templates").select(COLUMNS).eq("household_id", householdId).in("id", batch)).data as Row[] | null,
  );
  return new Map((await summarise(rows)).map((question) => [question.id, question]));
}

export type QuestionDetail = QuestionInput & { id: string; imageUrls: Record<string, string>; usedIn: number };

export async function getQuestion(id: string): Promise<QuestionDetail | null> {
  const supabase = await createServerClientInstance();
  const { data: row } = await supabase
    .from("question_templates")
    .select(
      "id, question_type, objective_id, assessment_objective_id, tier, difficulty, prompt_template, options_schema, parts, max_marks, model_answer, mark_scheme_rubric, image_paths",
    )
    .eq("id", id)
    .maybeSingle();

  if (!row) return null;

  const [urls, { count }] = await Promise.all([
    signedUrls(row.image_paths ?? []),
    supabase.from("assessment_items").select("id", { count: "exact", head: true }).eq("question_template_id", id),
  ]);

  const options = Array.isArray(row.options_schema)
    ? (row.options_schema as Array<{ letter: QuestionInput["options"][number]["letter"]; text: string; correct?: boolean }>)
    : [];

  return {
    id: row.id,
    kind: row.question_type,
    objectiveId: row.objective_id,
    assessmentObjectiveId: row.assessment_objective_id,
    tier: row.tier,
    difficulty: row.difficulty ?? "Standard",
    prompt: row.prompt_template,
    options: options.map(({ letter, text }) => ({ letter, text })),
    correctOption: options.find((option) => option.correct)?.letter ?? null,
    parts: Array.isArray(row.parts) ? row.parts : [],
    marks: row.max_marks,
    modelAnswer: row.question_type === "MCQ" ? "" : (row.model_answer ?? ""),
    markScheme: row.mark_scheme_rubric ?? "",
    imagePaths: row.image_paths ?? [],
    imageUrls: Object.fromEntries(urls),
    usedIn: count ?? 0,
  };
}

/** Insert or update. Returns the id so a new question can open in its own editor. */
export async function saveQuestion(row: QuestionRow & { created_by?: string | null }, id?: string) {
  const supabase = await createServerClientInstance();
  const { data, error } = id
    ? await supabase.from("question_templates").update(row).eq("id", id).select("id")
    : await supabase.from("question_templates").insert(row).select("id");

  if (error?.code === "23505") return { ok: false as const, error: "This exact question is already in the bank. Change it, or use the one that is there." };
  if (error) return { ok: false as const, error: error.message };
  const saved = data?.[0]?.id as string | undefined;
  if (!saved) return { ok: false as const, error: "The question was not saved. Sign in as the guardian and try again." };
  return { ok: true as const, id: saved };
}

/**
 * Deleting a question cascades to every assessment item and mark that uses it,
 * which would quietly rewrite a marked paper. So a question in use stays.
 */
export async function deleteQuestion(id: string) {
  const supabase = await createServerClientInstance();
  const { count } = await supabase
    .from("assessment_items")
    .select("id", { count: "exact", head: true })
    .eq("question_template_id", id);

  if ((count ?? 0) > 0) {
    return { ok: false as const, error: `This question is on ${count} assessment${count === 1 ? "" : "s"}. Remove it there first.` };
  }

  const { data, error } = await supabase.from("question_templates").delete().eq("id", id).select("id, image_paths");
  if (error) return { ok: false as const, error: error.message };
  if (!data?.length) return { ok: false as const, error: "Nothing was deleted. Sign in as the guardian and try again." };
  return { ok: true as const, imagePaths: (data[0]?.image_paths ?? []) as string[] };
}

export type ObjectiveTree = Array<{
  subjectCode: string;
  subjectName: string;
  versionId: string;
  topics: Array<{ code: string; name: string; objectives: Array<{ id: string; code: string; title: string; text: string }> }>;
}>;

/**
 * Subject -> topic -> objective for the learner's enrolled routes: what the
 * question editor and the bank filters choose from.
 */
export function objectiveTree(
  subjects: Array<{
    subjectCode: string;
    subjectName: string;
    versionId: string;
    objectives: Array<{ id: string; code: string; text: string; topicCode: string; topicName: string }>;
  }>,
): ObjectiveTree {
  return subjects.map((subject) => {
    const topics = new Map<string, { code: string; name: string; objectives: Array<{ id: string; code: string; title: string; text: string }> }>();
    for (const objective of subject.objectives) {
      const key = objective.topicCode || "-";
      const topic = topics.get(key) ?? { code: key, name: objective.topicName, objectives: [] };
      topic.objectives.push({
        id: objective.id,
        code: objective.code,
        text: objective.text,
        title: objective.text.length > 90 ? `${objective.text.slice(0, 87)}...` : objective.text,
      });
      topics.set(key, topic);
    }
    return {
      subjectCode: subject.subjectCode,
      subjectName: subject.subjectName,
      versionId: subject.versionId,
      topics: [...topics.values()]
        .sort((left, right) => naturalCompare(left.code, right.code))
        .map((topic) => ({ ...topic, objectives: topic.objectives.sort((left, right) => naturalCompare(left.code, right.code)) })),
    };
  });
}

/** Where each assessment that uses this question stands, for the edit lock. */
export async function questionUsageStates(questionId: string, now: Date = new Date()) {
  const supabase = await createServerClientInstance();
  const { data: items } = await supabase.from("assessment_items").select("assessment_id").eq("question_template_id", questionId);
  const ids = (items ?? []).map((item) => item.assessment_id as string);
  if (ids.length === 0) return [];

  const [{ data: assessments }, { data: sittings }] = await Promise.all([
    supabase.from("term_assessments").select("id, status, duration_minutes, assessment_category").in("id", ids),
    supabase.from("assessment_sittings").select("assessment_id, started_at, submitted_at").in("assessment_id", ids),
  ]);
  const sittingById = new Map((sittings ?? []).map((row) => [row.assessment_id, row]));

  return (assessments ?? []).map((assessment) => {
    const sitting = sittingById.get(assessment.id);
    return sittingState(
      {
        status: assessment.status ?? "Scheduled",
        timed: isTimed(assessment.assessment_category),
        durationMinutes: assessment.duration_minutes,
        sitting: sitting ? { startedAt: sitting.started_at, submittedAt: sitting.submitted_at } : null,
      },
      now,
    );
  });
}

/** Which of these are in the bank already, by the database's own fingerprint: the existing id for each row, or null. */
async function bankKeys(rows: QuestionRow[]) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase.rpc("question_content_keys", {
    p_rows: rows.map(({ prompt_template, options_schema, parts, image_paths }) => ({ prompt_template, options_schema, parts, image_paths })),
  });
  if (error) return { ok: false as const, error: error.message };
  const keys: string[] = [];
  for (const row of data as Array<{ row_index: number; content_key: string }>) keys[row.row_index] = row.content_key;

  const found = await collect<{ id: string; content_key: string }>(
    keys,
    async (batch) =>
      (await supabase.from("question_templates").select("id, content_key").eq("household_id", rows[0]!.household_id).in("content_key", batch)).data,
  );
  return { ok: true as const, keys, idByKey: new Map(found.map((row) => [row.content_key, row.id])) };
}

/** How many of these would be new: copies of the bank and repeats inside the list are not. */
export async function countNewQuestions(rows: QuestionRow[]) {
  if (rows.length === 0) return { ok: true as const, fresh: 0 };
  const known = await bankKeys(rows);
  if (!known.ok) return known;
  return { ok: true as const, fresh: new Set(known.keys.filter((key) => !known.idByKey.has(key))).size };
}

/**
 * Many questions in one insert, for the CSV import. An exact copy of a question in the bank is not
 * added again: its row gets the existing question's id. Returns an id per row, in input order.
 */
export async function saveQuestions(rows: Array<QuestionRow & { created_by?: string | null }>) {
  if (rows.length === 0) return { ok: true as const, ids: [] as string[], added: 0 };
  const known = await bankKeys(rows);
  if (!known.ok) return known;
  const { keys, idByKey } = known;

  const fresh = rows.filter((_, index) => !idByKey.has(keys[index]!) && keys.indexOf(keys[index]!) === index);
  if (fresh.length > 0) {
    const supabase = await createServerClientInstance();
    const { data, error } = await supabase.from("question_templates").insert(fresh).select("id, content_key");
    if (error) return { ok: false as const, error: error.message };
    if ((data ?? []).length !== fresh.length) return { ok: false as const, error: "Some questions were not saved. Sign in as the guardian and try again." };
    for (const row of data ?? []) idByKey.set(row.content_key as string, row.id as string);
  }
  return { ok: true as const, ids: keys.map((key) => idByKey.get(key)!), added: fresh.length };
}
