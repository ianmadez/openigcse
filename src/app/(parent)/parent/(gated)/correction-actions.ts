"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireGuardianSession } from "@/lib/auth/guardian-session";
import { reviewCorrection } from "@/lib/data/mistakes";

const decision = z.object({
  id: z.string().uuid("That is not a mistake id."),
  accept: z.boolean(),
  note: z.string().trim().max(1000).optional(),
});

/** Accepts a learner's rewritten answer, or sends it back with what is still missing. */
export async function reviewCorrectionAction(
  input: { id: string; accept: boolean; note?: string },
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;

  const parsed = decision.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the note." };

  const saved = await reviewCorrection(parsed.data.id, parsed.data.accept, parsed.data.note);
  if (!saved.ok) return saved;

  revalidatePath("/review");
  return {
    ok: true,
    message: !parsed.data.accept
      ? "Sent back with your note."
      : saved.resolved
        ? "Accepted. That mistake is fixed."
        : "Accepted. New questions on the same idea follow, starting in two days.",
  };
}
