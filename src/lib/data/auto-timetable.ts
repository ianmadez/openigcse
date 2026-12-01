import type { SupabaseClient } from "@supabase/supabase-js";

import { SUBJECT_COLOUR, toTimeString } from "@/lib/data/timetable-shared";
import { buildWeek } from "@/lib/planning/autoWeek";

/**
 * Writes a whole school week for one term from its enrolments, so a parent never has to draw
 * periods by hand. Takes the caller's client: the timetable page passes the guardian's session
 * client; onboarding passes the one it already writes the household with.
 */

const DAY_NUMBER: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export async function autoBuildWeek(
  client: SupabaseClient,
  input: { householdId: string; learnerId: string; termId: string; replace: boolean },
): Promise<{ ok: true; created: number } | { ok: false; error: string }> {
  const [{ data: term }, { data: enrollments }, { data: existing }] = await Promise.all([
    client
      .from("academic_terms")
      .select("study_days, daily_minutes_cap, school_day_start")
      .eq("id", input.termId)
      .eq("household_id", input.householdId)
      .maybeSingle<{ study_days: string[] | null; daily_minutes_cap: number | null; school_day_start: string | null }>(),
    client
      .from("learner_term_enrollments")
      .select("weekly_allocated_minutes, entry_routes(syllabus_versions(subjects(id, subject_code, subject_name)))")
      .eq("student_id", input.learnerId)
      .eq("academic_term_id", input.termId),
    client.from("timetable_slots").select("id").eq("academic_term_id", input.termId),
  ]);

  if (!term) return { ok: false, error: "That term was not found." };

  type Row = {
    weekly_allocated_minutes: number | null;
    entry_routes: { syllabus_versions: { subjects: { id: string; subject_code: string; subject_name: string } | null } | null } | null;
  };
  const subjects = ((enrollments ?? []) as unknown as Row[]).flatMap((row) => {
    const subject = row.entry_routes?.syllabus_versions?.subjects;
    return subject
      ? [{ subjectId: subject.id, code: subject.subject_code, name: subject.subject_name, weeklyMinutes: row.weekly_allocated_minutes ?? 0 }]
      : [];
  });
  if (subjects.length === 0) return { ok: false, error: "Choose the subjects first; the week is built from them." };

  if ((existing ?? []).length > 0) {
    if (!input.replace) return { ok: false, error: "This term already has a timetable." };
    const { error } = await client.from("timetable_slots").delete().eq("academic_term_id", input.termId);
    if (error) return { ok: false, error: error.message };
  }

  const days = (term.study_days ?? []).map((day) => DAY_NUMBER[day]).filter((day): day is number => Boolean(day));
  const [hours, minutes] = (term.school_day_start ?? "08:00").split(":").map(Number);
  const slots = buildWeek(subjects, {
    days: days.length > 0 ? days : [1, 2, 3, 4, 5],
    dayStart: (hours ?? 8) * 60 + (minutes ?? 0),
    dailyCap: term.daily_minutes_cap ?? null,
  });

  const codeById = new Map(subjects.map((subject) => [subject.subjectId, subject.code]));
  const { error } = await client.from("timetable_slots").insert(
    slots.map((slot) => ({
      household_id: input.householdId,
      academic_term_id: input.termId,
      day_of_week: slot.dayOfWeek,
      start_time: toTimeString(slot.startMinutes),
      end_time: toTimeString(slot.endMinutes),
      slot_type: slot.slotType,
      subject_id: slot.subjectId,
      title: slot.title,
      colour: slot.subjectId ? (SUBJECT_COLOUR[codeById.get(slot.subjectId) ?? ""] ?? "stem") : null,
    })),
  );
  if (error) return { ok: false, error: error.message };

  return { ok: true, created: slots.length };
}
