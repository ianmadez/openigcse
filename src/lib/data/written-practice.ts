import { signedUrls } from "@/lib/data/files";
import { createServerClientInstance } from "@/lib/supabase/server";

/** Written questions from the bank for one lesson. The answer is not included; question_answer() gives it when asked. */
export type WrittenQuestion = {
  id: string;
  prompt: string;
  parts: Array<{ label: string; prompt: string; marks: number }>;
  marks: number;
  images: string[];
};

export async function getWrittenPractice(objectiveId: string, limit = 6): Promise<WrittenQuestion[]> {
  const supabase = await createServerClientInstance();
  // learner_questions already leaves out anything on a paper that has not been sat.
  const { data } = await supabase
    .from("learner_questions")
    .select("id, prompt_template, parts, max_marks, image_paths")
    .eq("objective_id", objectiveId)
    .neq("question_type", "MCQ")
    .not("prompt_template", "like", "%Answer it on the paper.")
    .order("max_marks", { ascending: true })
    .order("id", { ascending: true })
    .limit(limit);
  const rows = data ?? [];
  const urls = await signedUrls(rows.flatMap((row) => (row.image_paths as string[] | null) ?? []));
  return rows.map((row) => ({
    id: row.id as string,
    prompt: row.prompt_template as string,
    parts: Array.isArray(row.parts) ? (row.parts as WrittenQuestion["parts"]) : [],
    marks: row.max_marks as number,
    images: ((row.image_paths as string[] | null) ?? []).map((path) => urls.get(path)).filter((url): url is string => Boolean(url)),
  }));
}

export async function getWrittenAnswer(questionId: string) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase.rpc("question_answer", { p_question_id: questionId });
  if (error) return { ok: false as const, error: error.message };
  const row = (data as Array<{ model_answer: string | null; mark_scheme: string }> | null)?.[0];
  if (!row) return { ok: false as const, error: "That question is not available." };
  return { ok: true as const, answer: row.model_answer ?? "", markScheme: row.mark_scheme };
}
