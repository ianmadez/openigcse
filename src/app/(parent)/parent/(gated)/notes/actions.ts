"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireGuardianSession } from "@/lib/auth/guardian-session";
import { approveLessonNotes, setLessonNoteStatus } from "@/lib/data/lesson-notes";

const schema = z.object({ id: z.string().uuid(), status: z.enum(["draft", "approved"]) });

export async function setNoteStatusAction(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That note could not be read." };
  const saved = await setLessonNoteStatus(parsed.data.id, parsed.data.status, guard.session.profileId);
  if (!saved.ok) return saved;
  revalidatePath("/parent/notes");
  revalidatePath("/learn/[code]", "page");
  return { ok: true };
}

const bulk = z.object({ ids: z.array(z.string().uuid()).min(1).max(500) });

export async function approveNotesAction(input: unknown): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = bulk.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Those notes could not be read." };
  const saved = await approveLessonNotes(parsed.data.ids, guard.session.profileId);
  if (!saved.ok) return saved;
  revalidatePath("/parent/notes");
  revalidatePath("/learn/[code]", "page");
  return saved;
}
