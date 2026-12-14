import { createServerClientInstance } from "@/lib/supabase/server";

/**
 * Books a parent adds from the app (feature 4). Page text is extracted in the browser; matching runs in Postgres
 * (match_library_book) and only adds suggested passages, never touching pinned or hidden ones.
 */

export type LibraryBook = {
  id: string;
  sha256: string;
  title: string;
  subjectCode: string;
  category: string;
  pageCount: number;
  status: "uploading" | "matching" | "ready" | "failed";
  passages: number;
  createdAt: string;
};

export async function listLibraryBooks(): Promise<LibraryBook[]> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("library_books")
    .select("id, sha256, title, subject_code, category, page_count, status, passages, created_at")
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id as string,
    sha256: r.sha256 as string,
    title: r.title as string,
    subjectCode: r.subject_code as string,
    category: r.category as string,
    pageCount: r.page_count as number,
    status: r.status as LibraryBook["status"],
    passages: r.passages as number,
    createdAt: r.created_at as string,
  }));
}

export async function createLibraryBook(input: {
  householdId: string;
  profileId: string | null;
  sha256: string;
  title: string;
  subjectCode: string;
  category: string;
  pageCount: number;
}) {
  const supabase = await createServerClientInstance();
  const { data: existing } = await supabase.from("library_books").select("id, status").eq("sha256", input.sha256).maybeSingle();
  if (existing && existing.status === "ready") return { ok: false as const, error: "This book is already in your library." };
  if (existing) await supabase.from("library_books").delete().eq("id", existing.id);
  const { data, error } = await supabase
    .from("library_books")
    .insert({
      household_id: input.householdId,
      sha256: input.sha256,
      title: input.title,
      subject_code: input.subjectCode,
      category: input.category,
      page_count: input.pageCount,
      created_by: input.profileId,
    })
    .select("id")
    .single();
  return error || !data ? { ok: false as const, error: error?.message ?? "The book was not saved." } : { ok: true as const, id: data.id as string };
}

export async function addLibraryPages(householdId: string, bookId: string, pages: Array<{ page: number; heading: string | null; body: string }>) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase.from("library_pages").upsert(
    pages.map((p) => ({ household_id: householdId, book_id: bookId, page: p.page, heading: p.heading, body: p.body })),
    { onConflict: "book_id,page" },
  );
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export async function matchLibraryBook(bookId: string) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase.rpc("match_library_book", { p_book: bookId });
  return error ? { ok: false as const, error: error.message } : { ok: true as const, passages: (data as number) ?? 0 };
}

export async function removeLibraryBook(bookId: string) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase.rpc("remove_library_book", { p_book: bookId });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

/** Pages of a book that matched a lesson, so the browser renders images only for those. */
export async function pagesNeedingImages(sha256: string) {
  const supabase = await createServerClientInstance();
  const { data } = await supabase.from("objective_passages").select("page_start, page_end").eq("book_sha256", sha256);
  const pages = new Set<number>();
  for (const r of data ?? []) for (let n = r.page_start as number; n <= (r.page_end as number); n += 1) pages.add(n);
  return [...pages].sort((a, b) => a - b);
}

export async function markBookImages(sha256: string) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase.from("objective_passages").update({ has_page_images: true }).eq("book_sha256", sha256);
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}

export type LibraryOverviewRow = {
  sha256: string;
  title: string;
  category: string;
  subjectCode: string;
  passages: number;
  lessons: number;
  hasImages: boolean;
};

/** Every book the household's lessons draw on, bulk library and uploads alike. */
export async function getLibraryOverview(): Promise<LibraryOverviewRow[]> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase.rpc("library_overview");
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    sha256: r.book_sha256 as string,
    title: r.book_title as string,
    category: r.book_category as string,
    subjectCode: r.subject_code as string,
    passages: Number(r.passages),
    lessons: Number(r.lessons),
    hasImages: Boolean(r.has_images),
  }));
}

export type BookPassageRow = {
  id: string;
  objectiveCode: string;
  objectiveText: string;
  kind: "read" | "practice";
  pageStart: number;
  pageEnd: number;
  heading: string | null;
  status: "suggested" | "confirmed" | "pinned" | "hidden";
};

/** The passages one book attaches to lessons, in syllabus order, for the parent's book page. */
export async function getBookPassages(sha256: string): Promise<{ title: string; rows: BookPassageRow[] }> {
  const supabase = await createServerClientInstance();
  const { data } = await supabase
    .from("objective_passages")
    .select("id, book_title, kind, page_start, page_end, heading, status, learning_objectives(objective_code, official_description)")
    .eq("book_sha256", sha256)
    .limit(2000);
  const rows = (data ?? []).map((r) => {
    const o = (Array.isArray(r.learning_objectives) ? r.learning_objectives[0] : r.learning_objectives) as
      | { objective_code: string; official_description: string }
      | null;
    return {
      id: r.id as string,
      objectiveCode: o?.objective_code ?? "",
      objectiveText: o?.official_description ?? "",
      kind: r.kind as "read" | "practice",
      pageStart: r.page_start as number,
      pageEnd: r.page_end as number,
      heading: (r.heading as string | null) ?? null,
      status: r.status as BookPassageRow["status"],
    };
  });
  rows.sort((a, b) => a.objectiveCode.localeCompare(b.objectiveCode, undefined, { numeric: true }) || a.pageStart - b.pageStart);
  return { title: (data?.[0]?.book_title as string) ?? "Book", rows };
}
