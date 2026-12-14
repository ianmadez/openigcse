import { createServerClientInstance } from "@/lib/supabase/server";

/**
 * Textbook passages matched to a syllabus objective (teaching plan, Stage B). The books themselves stay on the
 * household's machine; these rows carry the chosen pages and their text. RLS hides `hidden` rows from the learner
 * and lets only a parent change status.
 */

export type PassageKind = "read" | "practice";

export type PassageStatus = "suggested" | "confirmed" | "pinned" | "hidden";

export type ObjectivePassage = {
  id: string;
  objectiveId: string;
  kind: PassageKind;
  bookTitle: string;
  bookCategory: string;
  isMainBook: boolean;
  pageStart: number;
  pageEnd: number;
  heading: string | null;
  excerpt: string;
  rank: number;
  status: PassageStatus;
  /** Page images exist in the private `library` bucket at <household>/<sha16>/<page>.webp. */
  hasPageImages: boolean;
  bookSha256: string;
};

const STATUS_ORDER: Record<PassageStatus, number> = { pinned: 0, confirmed: 1, suggested: 2, hidden: 3 };

/** Read passages teach the objective; practice passages are textbook exercises for the Try step. */
export async function getPassagesForObjective(objectiveId: string, kind?: PassageKind): Promise<ObjectivePassage[]> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("objective_passages")
    .select("id, objective_id, kind, book_title, book_category, is_main_book, page_start, page_end, heading, excerpt, rank, status, has_page_images, book_sha256")
    .eq("objective_id", objectiveId)
    .order("rank", { ascending: true });
  const rows = kind ? (data ?? []).filter((row) => row.kind === kind) : (data ?? []);
  return rows
    .map((row) => ({
      id: row.id as string,
      objectiveId: row.objective_id as string,
      kind: row.kind as PassageKind,
      bookTitle: row.book_title as string,
      bookCategory: row.book_category as string,
      isMainBook: Boolean(row.is_main_book),
      pageStart: row.page_start as number,
      pageEnd: row.page_end as number,
      heading: (row.heading as string | null) ?? null,
      excerpt: row.excerpt as string,
      rank: row.rank as number,
      status: row.status as PassageStatus,
      hasPageImages: Boolean(row.has_page_images),
      bookSha256: row.book_sha256 as string,
    }))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.rank - b.rank);
}

export async function setPassageStatus(id: string, status: PassageStatus) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase
    .from("objective_passages")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}
