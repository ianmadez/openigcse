import { lessonNote, noteBlock, type NoteBlock } from "@/lib/lesson-notes/schema";
import { createServerClientInstance } from "@/lib/supabase/server";
import { z } from "zod";

/** Teaching notes for an objective (teaching plan, Stage A). Drafts are shown labelled; a parent approves them. */

export type LessonNoteView = {
  id: string;
  summary: string;
  blocks: NoteBlock[];
  sources: string[];
  status: "draft" | "approved";
  approvedAt: string | null;
};

export async function getLessonNote(objectiveId: string): Promise<LessonNoteView | null> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("lesson_notes")
    .select("id, summary, blocks, sources, status, approved_at")
    .eq("objective_id", objectiveId)
    .maybeSingle();
  if (!data) return null;
  // Rows are validated on import; re-check here so a hand-edited row cannot break the page.
  const blocks = z.array(noteBlock).safeParse(data.blocks);
  return {
    id: data.id as string,
    summary: data.summary as string,
    blocks: blocks.success ? blocks.data : [],
    sources: lessonNote.shape.sources.safeParse(data.sources).data ?? [],
    status: data.status as "draft" | "approved",
    approvedAt: (data.approved_at as string | null) ?? null,
  };
}

export async function setLessonNoteStatus(id: string, status: "draft" | "approved", profileId: string | null) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase
    .from("lesson_notes")
    .update({
      status,
      approved_by: status === "approved" ? profileId : null,
      approved_at: status === "approved" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export type LessonNoteListItem = {
  id: string;
  objectiveCode: string;
  objectiveText: string;
  summary: string;
  status: "draft" | "approved";
  updatedAt: string;
};

/** Every note in the household, drafts first, for the parent's review list. */
export async function listLessonNotes(): Promise<LessonNoteListItem[]> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("lesson_notes")
    .select("id, summary, status, updated_at, learning_objectives(objective_code, official_description)")
    .order("status", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(500);
  return (data ?? []).map((row) => {
    const objective = (Array.isArray(row.learning_objectives) ? row.learning_objectives[0] : row.learning_objectives) as
      | { objective_code: string; official_description: string }
      | null;
    return {
      id: row.id as string,
      objectiveCode: objective?.objective_code ?? "",
      objectiveText: objective?.official_description ?? "",
      summary: row.summary as string,
      status: row.status as "draft" | "approved",
      updatedAt: row.updated_at as string,
    };
  });
}

/** Approve several drafts at once (a parent approving a whole unit after spot-checking it). */
export async function approveLessonNotes(ids: string[], profileId: string | null) {
  if (ids.length === 0) return { ok: true as const, count: 0 };
  const supabase = await createServerClientInstance();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("lesson_notes")
    .update({ status: "approved", approved_by: profileId, approved_at: now, updated_at: now })
    .in("id", ids)
    .eq("status", "draft")
    .select("id");
  return error ? { ok: false as const, error: error.message } : { ok: true as const, count: data?.length ?? 0 };
}
