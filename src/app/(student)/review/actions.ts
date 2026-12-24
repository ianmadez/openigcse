"use server";

import { z } from "zod";

import { requireLearnerSession } from "@/lib/auth/learner-session";
import { resolveMistake } from "@/lib/data/mistakes";
import { recordPendingReviews } from "@/lib/data/retention";

const attemptSchema = z.object({
  id: z.string().uuid("That is not a mistake id."),
  questionId: z.string().uuid("That is not a question id.").optional(),
  option: z.string().trim().max(1).optional(),
  correction: z.string().trim().max(2000).optional(),
});

/**
 * One go at a mistake: the answer to its next question, or a rewritten answer for a parent.
 * resolve_mistake() in Postgres decides. The page is not refreshed here, so the learner can read
 * what the answer was before the entry moves on.
 */
export async function resolveMistakeAction(input: { id: string; questionId?: string; option?: string; correction?: string }) {
  const guard = await requireLearnerSession();
  if (!guard.ok) return guard;

  const parsed = attemptSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the answer." };

  const result = await resolveMistake(parsed.data.id, parsed.data);
  // A fresh question is evidence: fold it into the review schedule now. If this fails the event is
  // still there, and the next open of /review picks it up.
  if (result.ok && !result.awaitingParent) await recordPendingReviews(guard.learnerId, 20).catch(() => null);
  return result;
}
