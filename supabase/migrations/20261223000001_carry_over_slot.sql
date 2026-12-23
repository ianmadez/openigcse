-- A lesson carried over to a later day takes that day's timetable period.
--
-- The guard refused any slot_id change by a learner, so a carried lesson kept its old weekday's
-- period, today's period looked empty, and the next render of /today planned it a second time.
-- A learner may now change slot_id only while moving the item forward, and only to a period of
-- their own household for the same subject. Everything else in the guard is unchanged.

create or replace function public.day_plan_items_learner_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_household_staff() or not public.is_current_learner() then
    return new;
  end if;

  if (new.household_id, new.student_id, new.item_type, new.subject_id, new.learning_objective_id,
      new.activity_id, new.term_assessment_id, new.title, new.reasons, new.planned_minutes)
     is distinct from
     (old.household_id, old.student_id, old.item_type, old.subject_id, old.learning_objective_id,
      old.activity_id, old.term_assessment_id, old.title, old.reasons, old.planned_minutes) then
    raise exception 'Only a parent can change what is planned.' using errcode = '42501';
  end if;

  if new.slot_id is distinct from old.slot_id
     and not (new.plan_date > old.plan_date and exists (
       select 1 from timetable_slots s
       where s.id = new.slot_id
         and s.household_id = new.household_id
         and s.subject_id is not distinct from new.subject_id)) then
    raise exception 'Only a parent can change what is planned.' using errcode = '42501';
  end if;

  if new.plan_date < old.plan_date then
    raise exception 'A plan item can only move forward in time.' using errcode = '42501';
  end if;

  if new.status = 'done' and old.status <> 'done'
     and coalesce(current_setting('openigcse.finishing', true), '') <> 'on' then
    raise exception 'Use Finish to complete an item.' using errcode = '42501';
  end if;

  if old.status = 'done' and new.status <> 'done' then
    raise exception 'A finished item stays finished.' using errcode = '42501';
  end if;

  if new.status = 'skipped' and new.skip_reason is null then
    raise exception 'Say why the item was skipped.' using errcode = '23514';
  end if;

  return new;
end;
$$;
