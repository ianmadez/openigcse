-- Only call the app when a period is actually about to start. The pg_cron tick stays (it is a few
-- microseconds inside Postgres); the HTTP call to Vercel now happens only when some household has a
-- non-break period starting in the next 7 minutes of its own local time, on a term day that is not
-- a holiday or sick day. Nights, weekends and holidays make no calls at all.
create or replace function public.run_period_reminders()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
  v_url text;
begin
  if not exists (
    select 1
      from timetable_slots s
      join households h on h.id = s.household_id
      join academic_terms t on t.id = s.academic_term_id
      cross join lateral (
        -- An unknown zone name would make the whole tick error, so fall back to UTC.
        select (now() at time zone coalesce(
          (select z.name from pg_timezone_names z where z.name = h.timezone), 'UTC')) as local_now
      ) l
     where s.slot_type <> 'break'
       and s.day_of_week = extract(isodow from l.local_now)
       and l.local_now::date between t.start_date and t.end_date
       and s.start_time >= l.local_now::time
       and s.start_time <= (l.local_now + interval '7 minutes')::time
       and not exists (
         select 1 from timetable_overrides o
          where o.household_id = h.id
            and o.override_date = l.local_now::date
            and o.override_type in ('holiday', 'sick_day')
       )
  ) then
    return;
  end if;

  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';
  if v_secret is null or v_url is null then
    return;
  end if;
  perform net.http_get(
    url := v_url || '/api/cron/period-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.run_period_reminders() from public, anon, authenticated;
