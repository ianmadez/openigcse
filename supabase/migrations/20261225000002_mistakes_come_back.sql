-- A mistake comes back as a different question on the same idea, not the one he has just been told
-- the answer to. It takes three right answers on three different days to clear, each one as hard or
-- harder than the last; a miss drops it a step and brings an easier one tomorrow. Written work
-- starts with a rewritten answer a parent accepts, which counts as the first step.
--
-- A right answer to a fresh question is evidence, so it is logged as Application_Question and moves
-- mastery and the review schedule. Repeating a question he has seen is only an Error_Correction.

alter table mistake_notebook add column if not exists streak smallint not null default 0 check (streak between 0 and 3);
alter table mistake_notebook add column if not exists next_due_on date;
alter table mistake_notebook add column if not exists correction_accepted_at timestamptz;
alter table mistake_notebook add column if not exists parent_note text;

comment on column mistake_notebook.streak is 'Steps cleared out of three.';
comment on column mistake_notebook.next_due_on is 'The day it comes back; null means it is ready now.';

create table if not exists mistake_attempts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  student_id uuid not null references profiles (id) on delete cascade,
  mistake_id uuid not null references mistake_notebook (id) on delete cascade,
  question_template_id uuid references question_templates (id) on delete set null,
  chosen_option text not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists mistake_attempts_student_question_idx on mistake_attempts (student_id, question_template_id);
create index if not exists mistake_attempts_mistake_idx on mistake_attempts (mistake_id, created_at desc);

alter table mistake_attempts enable row level security;
drop policy if exists mistake_attempts_read on mistake_attempts;
create policy mistake_attempts_read on mistake_attempts
  for select to authenticated
  using (
    student_id = public.current_profile_id()
    or (public.is_household_staff() and public.is_household_student(student_id))
  );
revoke all on mistake_attempts from anon, public, authenticated;
grant select on mistake_attempts to authenticated;
grant all on mistake_attempts to service_role;

-- A learner's own entry starts at the beginning.
drop policy if exists mistake_notebook_learner_insert on mistake_notebook;
create policy mistake_notebook_learner_insert on mistake_notebook
  for insert to authenticated
  with check (
    student_id = public.current_profile_id()
    and public.is_current_learner()
    and source = 'student'
    and not resolved
    and term_assessment_id is null
    and resolved_at is null
    and correction_submitted_at is null
    and correction_accepted_at is null
    and parent_note is null
    and streak = 0
  );

create or replace function public.learner_today(p_student uuid)
returns date
language sql
stable
security definer
set search_path = public
as $$
  select (now() at time zone coalesce(h.timezone, 'UTC'))::date
  from profiles p join households h on h.id = p.household_id
  where p.id = p_student
$$;
revoke all on function public.learner_today(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------ which question comes next
-- Every question that could stand in for this mistake, best first: ones he has not met, closest to
-- the difficulty he is ready for. Questions on a paper he has not handed in never appear.
create or replace function public.mistake_candidates(p_mistake_id uuid)
returns table (question_id uuid, seen boolean, place bigint)
language sql
stable
security definer
set search_path = public
as $$
  with m as (
    select n.*, p.household_id,
      least(3, greatest(1,
        coalesce((select case o.difficulty when 'Intro' then 1 when 'ExamLevel' then 3 else 2 end
                  from question_templates o where o.id = n.question_template_id), 2)
        + n.streak
        - case when n.streak = 0 and exists (select 1 from mistake_attempts a where a.mistake_id = n.id) then 1 else 0 end
      )) as target
    from mistake_notebook n join profiles p on p.id = n.student_id
    where n.id = p_mistake_id
  ),
  c as (
    select q.id, m.id as mistake_id, m.target,
      case q.difficulty when 'Intro' then 1 when 'ExamLevel' then 3 else 2 end as level,
      greatest(
        (select max(a.created_at) from mistake_attempts a where a.student_id = m.student_id and a.question_template_id = q.id),
        (select max(x.created_at) from mistake_notebook x where x.student_id = m.student_id and x.question_template_id = q.id)
      ) as last_seen
    from m
    join question_templates q
      on q.household_id = m.household_id
     and q.question_type = 'MCQ'
     and (q.objective_id = m.objective_id or q.id = m.question_template_id)
    where coalesce(cardinality(q.image_paths), 0) = 0
      and jsonb_typeof(q.options_schema) = 'array'
      and exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(q.options_schema) = 'array' then q.options_schema else '[]'::jsonb end) o
        where coalesce((o ->> 'correct')::boolean, false)
      )
      and not exists (
        select 1 from assessment_items i
        where i.question_template_id = q.id
          and not exists (
            select 1 from assessment_sittings s
            where s.assessment_id = i.assessment_id and s.student_id = m.student_id and s.submitted_at is not null
          )
      )
  )
  select id, last_seen is not null,
    row_number() over (
      order by (last_seen is not null), last_seen, abs(level - target), level desc, md5(mistake_id::text || id::text)
    )
  from c
$$;
revoke all on function public.mistake_candidates(uuid) from public, anon, authenticated;

-- Written work, and anything with no question to ask, is corrected in his own words first.
create or replace function public.mistake_needs_correction(p_mistake_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select n.correction_accepted_at is null
    and (
      not exists (select 1 from question_templates q where q.id = n.question_template_id and q.question_type = 'MCQ')
      or not exists (select 1 from public.mistake_candidates(n.id))
    )
  from mistake_notebook n where n.id = p_mistake_id
$$;
revoke all on function public.mistake_needs_correction(uuid) from public, anon, authenticated;

-- What each open mistake is waiting for, with the next question for the ones that are ready.
-- Key-free: options never carry which one is right.
create or replace function public.mistake_states(p_student uuid)
returns table (
  mistake_id uuid, state text, question_id uuid, prompt text, options jsonb, difficulty text, seen boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row mistake_notebook%rowtype;
  v_today date := public.learner_today(p_student);
  v_used uuid[] := '{}';
begin
  if not (
    p_student = public.current_profile_id()
    or (public.is_household_staff() and public.is_household_student(p_student))
  ) or public.current_profile_id() is null then
    raise exception 'That notebook is not available.' using errcode = '42501';
  end if;

  for v_row in
    select * from mistake_notebook n
    where n.student_id = p_student and n.resolved is not true
    order by n.next_due_on nulls first, n.created_at
  loop
    mistake_id := v_row.id;
    question_id := null; prompt := null; options := null; difficulty := null; seen := null;

    if public.mistake_needs_correction(v_row.id) then
      state := case when v_row.correction_submitted_at is null then 'correct' else 'waiting' end;
    elsif v_row.next_due_on > v_today then
      state := 'later';
    else
      state := 'redo';
      -- Two mistakes on one idea get two different questions.
      select c.question_id, c.seen into question_id, seen
      from public.mistake_candidates(v_row.id) c
      order by (c.question_id = any (v_used)), c.place
      limit 1;
      v_used := v_used || question_id;

      select q.prompt_template, q.difficulty,
        (select jsonb_agg(o - 'correct' order by n) from jsonb_array_elements(q.options_schema) with ordinality e(o, n))
      into prompt, difficulty, options
      from question_templates q where q.id = question_id;
    end if;
    return next;
  end loop;
end;
$$;
revoke all on function public.mistake_states(uuid) from public, anon;
grant execute on function public.mistake_states(uuid) to authenticated;

-- ------------------------------------------------------------ an attempt
drop function if exists public.resolve_mistake(uuid, text, text);
create or replace function public.resolve_mistake(
  p_mistake_id uuid,
  p_option text default null,
  p_correction text default null,
  p_question_id uuid default null
)
returns table (
  resolved boolean, awaiting_parent boolean, correct boolean, correct_option text, explanation text, streak int, next_due_on date
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_student uuid := public.current_profile_id();
  v_today date;
  v_mistake mistake_notebook%rowtype;
  v_question question_templates%rowtype;
  v_seen boolean;
  v_key text;
  v_ok boolean;
  v_streak int;
  v_due date;
begin
  if v_student is null or not public.is_current_learner() then
    raise exception 'Only the learner can resolve their own mistake.' using errcode = '42501';
  end if;
  v_today := public.learner_today(v_student);

  select * into v_mistake from mistake_notebook n where n.id = p_mistake_id and n.student_id = v_student for update;
  if not found then
    raise exception 'That mistake is not in your notebook.' using errcode = 'P0002';
  end if;

  if v_mistake.resolved then
    return query select true, false, true, null::text, null::text, v_mistake.streak::int, null::date;
    return;
  end if;

  if public.mistake_needs_correction(p_mistake_id) then
    if p_correction is null or length(trim(p_correction)) < 3 then
      raise exception 'Write what the right answer is, so a parent can check it.' using errcode = '22023';
    end if;
    update mistake_notebook n
    set student_reflection = trim(p_correction), correction_submitted_at = now()
    where n.id = p_mistake_id;
    return query select false, true, null::boolean, null::text, null::text, v_mistake.streak::int, null::date;
    return;
  end if;

  if p_question_id is null or p_option is null or trim(p_option) = '' then
    raise exception 'Pick an answer first. If there is no question to answer, refresh the page.' using errcode = '22023';
  end if;
  if v_mistake.next_due_on > v_today then
    raise exception 'You have done this one for now. It comes back on %.', to_char(v_mistake.next_due_on, 'FMDD FMMonth') using errcode = '22023';
  end if;

  select c.seen into v_seen from public.mistake_candidates(p_mistake_id) c where c.question_id = p_question_id;
  if not found then
    raise exception 'That question has changed. Refresh the page for a new one.' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from mistake_attempts a
    where a.student_id = v_student and a.question_template_id = p_question_id and a.created_at > now() - interval '12 hours'
  ) then
    raise exception 'You have just answered this question. Refresh the page for a different one.' using errcode = '22023';
  end if;

  select * into v_question from question_templates q where q.id = p_question_id;
  select o ->> 'letter' into v_key
  from jsonb_array_elements(v_question.options_schema) o
  where coalesce((o ->> 'correct')::boolean, false)
  limit 1;
  v_ok := upper(trim(p_option)) = v_key;

  insert into mistake_attempts (household_id, student_id, mistake_id, question_template_id, chosen_option, correct)
  values (v_question.household_id, v_student, p_mistake_id, p_question_id, upper(trim(p_option)), v_ok);

  insert into learning_events (student_id, objective_id, event_type, score_ratio, actual_minutes_spent, flagged_stuck)
  values (
    v_student, v_mistake.objective_id,
    case when v_seen then 'Error_Correction' else 'Application_Question' end,
    case when v_ok then 1 else 0 end, 0, false
  );

  v_streak := case when v_ok then v_mistake.streak + 1 else greatest(v_mistake.streak - 1, 0) end;
  v_due := case when not v_ok then v_today + 1 when v_streak = 1 then v_today + 2 when v_streak = 2 then v_today + 6 end;

  update mistake_notebook n
  set streak = v_streak,
      next_due_on = v_due,
      resolved = v_streak >= 3,
      resolved_at = case when v_streak >= 3 then now() end
  where n.id = p_mistake_id;

  return query select v_streak >= 3, false, v_ok, v_key, v_question.mark_scheme_rubric, v_streak, v_due;
end;
$$;
revoke all on function public.resolve_mistake(uuid, text, text, uuid) from public, anon;
grant execute on function public.resolve_mistake(uuid, text, text, uuid) to authenticated;

-- ------------------------------------------------------------ the parent's side
-- Accepting a rewritten answer is step one of three when there are questions to follow it with, and
-- the end of it when there are none. Sending it back keeps his words and adds a note.
create or replace function public.review_correction(p_mistake_id uuid, p_accept boolean, p_note text default null)
returns table (resolved boolean, next_due_on date)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_mistake mistake_notebook%rowtype;
  v_more boolean;
begin
  select * into v_mistake from mistake_notebook n where n.id = p_mistake_id for update;
  if not found or not public.is_household_staff() or not public.is_household_student(v_mistake.student_id) then
    raise exception 'That correction is not in this household.' using errcode = '42501';
  end if;
  if v_mistake.resolved or v_mistake.correction_submitted_at is null or v_mistake.correction_accepted_at is not null then
    raise exception 'That correction is not waiting for you any more.' using errcode = '22023';
  end if;

  if not coalesce(p_accept, false) then
    if length(trim(coalesce(p_note, ''))) < 3 then
      raise exception 'Say what is still missing, so the next try is better.' using errcode = '22023';
    end if;
    update mistake_notebook n set correction_submitted_at = null, parent_note = trim(p_note) where n.id = p_mistake_id;
    return query select false, null::date;
    return;
  end if;

  v_more := exists (select 1 from public.mistake_candidates(p_mistake_id));
  update mistake_notebook n
  set correction_accepted_at = now(),
      parent_note = null,
      streak = case when v_more then 1 else 3 end,
      next_due_on = case when v_more then public.learner_today(n.student_id) + 2 end,
      resolved = not v_more,
      resolved_at = case when v_more then null else now() end
  where n.id = p_mistake_id;
  return query select not v_more, case when v_more then public.learner_today(v_mistake.student_id) + 2 end;
end;
$$;
revoke all on function public.review_correction(uuid, boolean, text) from public, anon;
grant execute on function public.review_correction(uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------ a wrong quick check goes in by itself
create or replace function public.note_wrong_check(p_student uuid, p_question_id uuid, p_option text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_question question_templates%rowtype;
  v_today date := public.learner_today(p_student);
  v_open uuid;
  v_chosen text;
  v_right text;
begin
  select * into v_question from question_templates where id = p_question_id;

  -- Already being worked on: this slip sets it back a step instead of adding another entry.
  select id into v_open
  from mistake_notebook
  where student_id = p_student and resolved is not true
    and (question_template_id = p_question_id or objective_id = v_question.objective_id)
  order by (question_template_id = p_question_id) desc nulls last, created_at desc
  limit 1;

  if v_open is not null then
    update mistake_notebook
    set streak = greatest(streak - 1, 0),
        next_due_on = case when next_due_on is null then null else least(next_due_on, v_today + 1) end
    where id = v_open;
    return;
  end if;

  select max(o ->> 'text') filter (where o ->> 'letter' = upper(trim(p_option))),
         max(o ->> 'text') filter (where coalesce((o ->> 'correct')::boolean, false))
  into v_chosen, v_right
  from jsonb_array_elements(v_question.options_schema) o;

  insert into mistake_notebook (
    student_id, objective_id, question_template_id, error_category, question_snapshot,
    student_wrong_answer, correct_model_answer, source, next_due_on
  )
  values (
    p_student, v_question.objective_id, p_question_id, 'ConceptGap', v_question.prompt_template,
    coalesce(v_chosen, upper(trim(p_option))), coalesce(v_right, ''), 'student', v_today + 1
  );
end;
$$;
revoke all on function public.note_wrong_check(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.answer_checkpoint(p_question_id uuid, p_option text, p_kind text default 'recall')
returns table (correct boolean, correct_option text, explanation text, event_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid := public.current_profile_id();
  v_question question_templates%rowtype;
  v_key text;
  v_ok boolean;
  v_event uuid;
begin
  if v_student is null or not public.is_current_learner() then
    raise exception 'Only a learner can answer a checkpoint.' using errcode = '42501';
  end if;
  if p_kind not in ('recall', 'practice') then
    raise exception 'Unknown checkpoint kind.' using errcode = '22023';
  end if;

  select * into v_question
  from question_templates
  where id = p_question_id and household_id = public.current_household_id() and question_type = 'MCQ';
  if not found then
    raise exception 'That question is not available.' using errcode = 'P0002';
  end if;

  -- A question on a paper can be practised only after that paper is handed in.
  if exists (
    select 1 from assessment_items i
    where i.question_template_id = p_question_id
      and not exists (
        select 1 from assessment_sittings s
        where s.assessment_id = i.assessment_id and s.student_id = v_student and s.submitted_at is not null
      )
  ) then
    raise exception 'That question is on a paper you have not sat yet.' using errcode = '42501';
  end if;

  select o ->> 'letter' into v_key
  from jsonb_array_elements(v_question.options_schema) o
  where coalesce((o ->> 'correct')::boolean, false)
  limit 1;

  v_ok := v_key is not null and upper(trim(p_option)) = v_key;

  insert into learning_events (student_id, objective_id, event_type, score_ratio, actual_minutes_spent, flagged_stuck)
  values (
    v_student,
    v_question.objective_id,
    case p_kind when 'practice' then 'Application_Question' else 'Active_Recall' end,
    case when v_ok then 1 else 0 end,
    0,
    false
  )
  returning id into v_event;

  if not v_ok and v_key is not null then
    perform public.note_wrong_check(v_student, p_question_id, p_option);
  end if;

  return query select v_ok, v_key, v_question.mark_scheme_rubric, v_event;
end;
$$;

-- He says why he slipped; a parent can change it. A reason given at the marking desk stands.
create or replace function public.set_mistake_reason(p_question_id uuid, p_category text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid := public.current_profile_id();
begin
  if v_student is null or not public.is_current_learner() then
    raise exception 'Only the learner can say why.' using errcode = '42501';
  end if;
  update mistake_notebook set error_category = p_category
  where id = (
    select n.id from mistake_notebook n
    where n.student_id = v_student and n.source = 'student' and n.resolved is not true
      and (n.question_template_id = p_question_id
           or n.objective_id = (select q.objective_id from question_templates q where q.id = p_question_id))
    order by (n.question_template_id = p_question_id) desc nulls last, n.created_at desc
    limit 1
  );
end;
$$;
revoke all on function public.set_mistake_reason(uuid, text) from public, anon;
grant execute on function public.set_mistake_reason(uuid, text) to authenticated;
