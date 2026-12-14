import { createServerClientInstance } from "@/lib/supabase/server";

/** Single past-paper questions linked to an objective (feature 3), with signed URLs for their images. */

export type ExamQuestion = {
  id: string;
  sourceTitle: string;
  paperRef: string | null;
  questionNumber: number | null;
  marks: number | null;
  images: string[];
};

export async function getExamQuestions(objectiveId: string, limit = 6): Promise<ExamQuestion[]> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("exam_questions")
    .select("id, source_title, paper_ref, question_number, marks, image_paths")
    .eq("objective_id", objectiveId)
    .eq("hidden", false)
    .order("rank", { ascending: true })
    .limit(limit);
  const rows = data ?? [];
  const paths = rows.flatMap((r) => (r.image_paths as string[]) ?? []);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("library").createSignedUrls(paths, 60 * 60);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id as string,
    sourceTitle: r.source_title as string,
    paperRef: (r.paper_ref as string | null) ?? null,
    questionNumber: (r.question_number as number | null) ?? null,
    marks: (r.marks as number | null) ?? null,
    images: ((r.image_paths as string[]) ?? []).map((p) => urls.get(p)).filter((u): u is string => Boolean(u)),
  }));
}
