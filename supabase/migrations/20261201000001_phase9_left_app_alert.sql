-- Phase 9 (soft lock): tell the parent when the learner switches away from the app during a lesson.
-- The study device runs Windows Home, so there is no hard kiosk; this is the "you get told" half.
alter table kiosk_sessions add column if not exists left_alerted_at timestamptz;

create or replace function public.record_heartbeat(
  p_route text,
  p_item uuid default null,
  p_focus text default 'visible',
  p_timer_running boolean default false
)
returns table (session_id uuid, screen_message text, screen_message_at timestamptz, day_ended boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_student uuid := public.current_profile_id();
  v_household uuid := public.current_household_id();
  v_tz text;
  v_today date;
  v_device uuid;
  v_session kiosk_sessions%rowtype;
  v_slot record;
  v_day_end time;
  v_new_idle timestamptz;
begin
  if v_student is null or not public.is_current_learner() then
    raise exception 'Only the learner''s device sends a heartbeat.' using errcode = '42501';
  end if;
  if p_focus not in ('visible', 'hidden', 'blurred') then
    p_focus := 'visible';
  end if;
  if p_item is not null and not exists (select 1 from day_plan_items where id = p_item and student_id = v_student) then
    p_item := null;
  end if;

  select coalesce(timezone, 'UTC') into v_tz from households where id = v_household;
  v_today := (now() at time zone v_tz)::date;

  update devices set last_seen_at = now(), active_route = left(p_route, 120), visibility_state = p_focus
   where auth_user_id = auth.uid() and revoked_at is null;
  select id into v_device from devices
   where auth_user_id = auth.uid() and revoked_at is null
   order by last_seen_at desc nulls last limit 1;

  insert into kiosk_sessions (student_id, household_id, session_date, session_start, device_id)
  values (v_student, v_household, v_today, now(), v_device)
  on conflict (student_id, session_date) do nothing;

  select * into v_session from kiosk_sessions
   where student_id = v_student and session_date = v_today for update;

  select * into v_slot from public.current_slot(v_household);

  -- Idle: in a lesson-type period with no timer running.
  if v_slot.slot_id is not null and v_slot.slot_type in ('subject', 'revision', 'free_study') and not p_timer_running then
    v_new_idle := coalesce(v_session.idle_since, now());
  else
    v_new_idle := null;
  end if;

  update kiosk_sessions
     set household_id = v_household,
         device_id = coalesce(v_device, device_id),
         current_route = left(p_route, 120),
         current_item_id = p_item,
         focus_state = p_focus,
         timer_running = p_timer_running,
         last_heartbeat_at = now(),
         idle_since = v_new_idle,
         unfocused_count = unfocused_count + case when p_focus <> 'visible' and coalesce(focus_state, 'visible') = 'visible' then 1 else 0 end
   where id = v_session.id;

  -- Left the app: the learner switched away during a lesson-type period. Once per 5 minutes.
  if p_focus <> 'visible' and coalesce(v_session.focus_state, 'visible') = 'visible'
     and v_slot.slot_id is not null and v_slot.slot_type in ('subject', 'revision', 'free_study', 'assessment')
     and (v_session.left_alerted_at is null or v_session.left_alerted_at < now() - interval '5 minutes') then
    insert into notifications (household_id, recipient_profile_id, kind, title, body, link_url)
    select v_household, p.id, 'left_app', 'Left the study app',
           'Switched away from OpenIGCSE during ' || coalesce(v_slot.title, 'a lesson period') || '.',
           '/parent/live'
      from profiles p
     where p.household_id = v_household and p.role <> 'student';
    update kiosk_sessions set left_alerted_at = now() where id = v_session.id;
  end if;

  if v_new_idle is not null
     and v_new_idle <= now() - interval '15 minutes'
     and (v_session.idle_alerted_at is null or v_session.idle_alerted_at < v_new_idle) then
    insert into notifications (household_id, recipient_profile_id, kind, title, body, link_url)
    select v_household, p.id, 'idle', 'No timer running',
           'Nothing has been started for 15 minutes in ' || coalesce(v_slot.title, 'a lesson period') || '.',
           '/parent/live'
      from profiles p
     where p.household_id = v_household and p.role <> 'student';
    update kiosk_sessions set idle_alerted_at = now() where id = v_session.id;
  end if;

  -- After the last slot of the day (or the term's school day end) the digest goes once.
  select coalesce(max(s.end_time), max(t.school_day_end)) into v_day_end
    from academic_terms t
    left join timetable_slots s on s.academic_term_id = t.id
      and s.day_of_week = extract(isodow from (now() at time zone v_tz))
   where t.household_id = v_household and t.status = 'active';
  if v_day_end is not null and (now() at time zone v_tz)::time >= v_day_end then
    perform public.send_digest(v_session.id);
  end if;

  return query
    select k.id, k.screen_message, k.screen_message_at, k.day_ended_at is not null
      from kiosk_sessions k where k.id = v_session.id;
end;
$$;

revoke all on function public.record_heartbeat(text, uuid, text, boolean) from public, anon;
grant execute on function public.record_heartbeat(text, uuid, text, boolean) to authenticated;
