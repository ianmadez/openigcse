import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { notifyRecipients } from "@/lib/push/notify";
import { safeTimeZone } from "@/lib/utils/timezone";

/**
 * Period-start reminders. A schedule calls this every five minutes; it finds each household's
 * timetable periods starting within the next LEAD minutes (household-local time), writes one
 * `period_start` notification per learner, period and date, and hands those rows to
 * `notifyRecipients`, which applies quiet hours and delivers Web Push.
 *
 * Like notify.ts this runs with no signed-in user, so it uses the service-role client (an
 * extension of the Phase 5 push ruling). It only reads timetables, terms and overrides and only
 * writes notifications addressed to the household's own learner.
 */

const LEAD_MINUTES = 5;
/** The job runs every 5 minutes; the window overlaps a little so a late run misses nothing. */
const WINDOW_MINUTES = 7;
const NO_SCHOOL = new Set(["holiday", "sick_day"]);

function localNow(timeZone: string, now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return { date, dayOfWeek: weekday === 0 ? 7 : weekday, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

type SlotRow = {
  id: string;
  household_id: string;
  academic_term_id: string;
  start_time: string;
  end_time: string;
  slot_type: string;
  title: string | null;
  subjects: { subject_name: string } | null;
};

export async function sendPeriodReminders(now = new Date()) {
  const admin = createAdminClient();

  const { data: households, error } = await admin.from("households").select("id, timezone");
  if (error) return { ok: false as const, error: error.message };

  let created = 0;
  let sent = 0;

  for (const household of households ?? []) {
    const tz = safeTimeZone(household.timezone as string | null);
    const local = localNow(tz, now);

    const [{ data: terms }, { data: override }, { data: learners }] = await Promise.all([
      admin
        .from("academic_terms")
        .select("id")
        .eq("household_id", household.id)
        .lte("start_date", local.date)
        .gte("end_date", local.date),
      admin
        .from("timetable_overrides")
        .select("override_type")
        .eq("household_id", household.id)
        .eq("override_date", local.date)
        .maybeSingle(),
      admin.from("profiles").select("id").eq("household_id", household.id).eq("role", "student"),
    ]);

    if (!terms?.length || !learners?.length) continue;
    if (override && NO_SCHOOL.has(override.override_type as string)) continue;

    const { data: slots } = await admin
      .from("timetable_slots")
      .select("id, household_id, academic_term_id, start_time, end_time, slot_type, title, subjects(subject_name)")
      .in(
        "academic_term_id",
        terms.map((term) => term.id),
      )
      .eq("day_of_week", local.dayOfWeek)
      .neq("slot_type", "break")
      .returns<SlotRow[]>();

    const due = (slots ?? []).filter((slot) => {
      const until = toMinutes(slot.start_time) - local.minutes;
      return until >= 0 && until <= WINDOW_MINUTES;
    });
    if (!due.length) continue;

    const rows = due.flatMap((slot) => {
      const name = slot.subjects?.subject_name ?? slot.title ?? slot.slot_type.replace("_", " ");
      const until = Math.max(0, toMinutes(slot.start_time) - local.minutes);
      const startText = slot.start_time.slice(0, 5);
      return learners.map((learner) => ({
        household_id: household.id,
        recipient_profile_id: learner.id,
        kind: "period_start",
        title: until <= 1 ? `${name} is starting` : `${name} starts in ${until} min`,
        body: `Your ${name} period starts at ${startText}. Open Today to begin.`,
        link_url: "/today",
        dedupe_key: `period_start:${learner.id}:${slot.id}:${local.date}`,
      }));
    });

    const { data: inserted, error: insertError } = await admin
      .from("notifications")
      .upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true })
      .select("id");
    if (insertError) {
      console.warn(`period reminders for ${household.id}: ${insertError.message}`);
      continue;
    }
    const ids = (inserted ?? []).map((row) => row.id as string);
    created += ids.length;
    if (ids.length) sent += (await notifyRecipients({ notificationIds: ids })).sent;
  }

  return { ok: true as const, created, sent, leadMinutes: LEAD_MINUTES };
}
