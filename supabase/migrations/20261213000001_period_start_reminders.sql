-- Period-start reminders: a push to the learner a few minutes before each timetable period.
-- The scheduled job writes one notification per learner, period and date; this key makes a
-- second run of the job (or two overlapping runs) a no-op instead of a second buzz.
alter table notifications add column if not exists dedupe_key text;
create unique index if not exists notifications_dedupe_key_idx
  on notifications (dedupe_key) where dedupe_key is not null;
