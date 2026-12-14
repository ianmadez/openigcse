"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireGuardianSession } from "@/lib/auth/guardian-session";
import {
  addLibraryPages,
  createLibraryBook,
  markBookImages,
  matchLibraryBook,
  pagesNeedingImages,
  removeLibraryBook,
} from "@/lib/data/library";
import { setPassageStatus } from "@/lib/data/objective-passages";

type Fail = { ok: false; error: string };

const createSchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  title: z.string().trim().min(1).max(200),
  subjectCode: z.string().regex(/^\d{4}$/),
  category: z.enum(["textbooks", "workbooks", "notes", "guides", "papers", "other"]),
  pageCount: z.number().int().min(1).max(3000),
});

export async function createBookAction(input: unknown): Promise<{ ok: true; id: string; householdId: string } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the title and subject." };
  const saved = await createLibraryBook({ ...parsed.data, householdId: guard.session.householdId, profileId: guard.session.profileId });
  return saved.ok ? { ...saved, householdId: guard.session.householdId } : saved;
}

const pagesSchema = z.object({
  bookId: z.string().uuid(),
  pages: z
    .array(z.object({ page: z.number().int().min(1), heading: z.string().max(300).nullable(), body: z.string().max(20000) }))
    .min(1)
    .max(40),
});

export async function addPagesAction(input: unknown): Promise<{ ok: true } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = pagesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "A batch of pages could not be read." };
  return addLibraryPages(guard.session.householdId, parsed.data.bookId, parsed.data.pages);
}

export async function matchBookAction(input: unknown): Promise<{ ok: true; passages: number; pages: number[] } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = z.object({ bookId: z.string().uuid(), sha256: z.string() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That book could not be read." };
  const matched = await matchLibraryBook(parsed.data.bookId);
  if (!matched.ok) return matched;
  revalidatePath("/parent/library");
  return { ok: true, passages: matched.passages, pages: await pagesNeedingImages(parsed.data.sha256) };
}

export async function markImagesAction(input: unknown): Promise<{ ok: true } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = z.object({ sha256: z.string().regex(/^[0-9a-f]{64}$/) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That book could not be read." };
  return markBookImages(parsed.data.sha256);
}

export async function removeBookAction(input: unknown): Promise<{ ok: true } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = z.object({ bookId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That book could not be read." };
  const removed = await removeLibraryBook(parsed.data.bookId);
  if (removed.ok) revalidatePath("/parent/library");
  return removed;
}

const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(["pinned", "confirmed", "hidden"]), sha256: z.string() });

/** Pin a passage to the top of its lesson, hide it from the learner, or put it back to normal. */
export async function setPassageStatusAction(input: unknown): Promise<{ ok: true } | Fail> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That passage could not be read." };
  const saved = await setPassageStatus(parsed.data.id, parsed.data.status);
  if (saved.ok) {
    revalidatePath(`/parent/library/${parsed.data.sha256}`);
    revalidatePath("/learn/[code]", "page");
  }
  return saved;
}
