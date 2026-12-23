"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireGuardianSession } from "@/lib/auth/guardian-session";
import { getAuthContext } from "@/lib/auth/session";
import { saveProblemReport, setProblemReportStatus } from "@/lib/data/problem-reports";

function refresh() {
  revalidatePath("/report");
  revalidatePath("/parent/report");
}

/** Either side can report; RLS ties the row to the caller's own profile and household. */
export async function saveProblemReportAction(input: { id: string; category: string; summary: string; details: string; page: string | null }) {
  const who = await getAuthContext();
  if (!who?.profileId || !who.householdId) return { ok: false as const, error: "Sign in to keep reports in the list." };
  const parsed = z
    .object({
      id: z.string().uuid(),
      category: z.string().trim().min(1).max(60),
      summary: z.string().trim().min(1).max(140),
      details: z.string().trim().min(1).max(4000),
      page: z.string().max(300).nullable(),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "That report could not be read." };

  const result = await saveProblemReport({ ...parsed.data, householdId: who.householdId, reporterId: who.profileId });
  if (result.ok) refresh();
  return result;
}

/** Only a parent resolves or reopens a report. */
export async function setProblemReportStatusAction(input: { id: string; status: "open" | "resolved" }) {
  const guard = await requireGuardianSession();
  if (!guard.ok) return guard;
  const parsed = z.object({ id: z.string().uuid(), status: z.enum(["open", "resolved"]) }).safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "That report could not be read." };

  const result = await setProblemReportStatus(parsed.data.id, parsed.data.status);
  if (result.ok) refresh();
  return result;
}
