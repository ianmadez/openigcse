import { createServerClientInstance } from "@/lib/supabase/server";

export type ReportStatus = "open" | "resolved";

export type ProblemReport = {
  id: string;
  category: string;
  summary: string;
  details: string;
  page: string | null;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
  reporterName: string | null;
};

type Row = {
  id: string;
  category: string;
  summary: string;
  details: string;
  page: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
  profiles: { display_name: string } | null;
};

/** Every report of the household, earliest first. A failed read is returned, not shown as an empty list. */
export async function getProblemReports(householdId: string): Promise<{ reports: ProblemReport[]; error: string | null }> {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase
    .from("problem_reports")
    .select("id, category, summary, details, page, status, created_at, resolved_at, profiles(display_name)")
    .eq("household_id", householdId)
    .order("created_at", { ascending: true })
    .returns<Row[]>();
  if (error) return { reports: [], error: error.message };
  return {
    error: null,
    reports: data.map((row) => ({
      id: row.id,
      category: row.category,
      summary: row.summary,
      details: row.details,
      page: row.page,
      status: row.status,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      reporterName: row.profiles?.display_name ?? null,
    })),
  };
}

/** The id comes from the form, so sending the same report again after a lost reply does not add a second one. */
export async function saveProblemReport(input: {
  id: string;
  householdId: string;
  reporterId: string;
  category: string;
  summary: string;
  details: string;
  page: string | null;
}) {
  const supabase = await createServerClientInstance();
  const { error } = await supabase.from("problem_reports").insert({
    id: input.id,
    household_id: input.householdId,
    reporter_id: input.reporterId,
    category: input.category,
    summary: input.summary,
    details: input.details,
    page: input.page,
  });
  if (error && error.code !== "23505") return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function setProblemReportStatus(id: string, status: ReportStatus) {
  const supabase = await createServerClientInstance();
  const { data, error } = await supabase
    .from("problem_reports")
    .update({ status, resolved_at: status === "resolved" ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id");
  if (error) return { ok: false as const, error: error.message };
  return data.length ? { ok: true as const } : { ok: false as const, error: "That report is not in this household." };
}
