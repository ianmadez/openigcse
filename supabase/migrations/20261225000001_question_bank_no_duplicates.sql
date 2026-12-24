-- The question bank refuses exact duplicates, and learners can check their written practice.
--
-- 1. content_key: a fingerprint of what the learner sees (prompt, options in any order, parts, pictures), unique per
--    household. Spacing does not count; wording, capitals and figures do ("5 mW" is not "5 MW").
-- 2. question_content_keys(): the same fingerprint for rows not saved yet, so the app can say what is already there.
-- 3. question_answer(): the model answer to a written question, for practice in a lesson. Refused while the question is
--    on a paper the learner has not handed in, like answer_checkpoint().

create or replace function public.question_content_key(p_prompt text, p_options jsonb, p_parts jsonb, p_images text[])
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select md5(concat_ws(
    E'\x1f',
    regexp_replace(btrim(coalesce(p_prompt, ''), E' \t\r\n'), '\s+', ' ', 'g'),
    coalesce((
      select string_agg(t, E'\x1e' order by t collate "C")
      from (
        select regexp_replace(btrim(case when jsonb_typeof(o) = 'object' then o ->> 'text' else o #>> '{}' end, E' \t\r\n'), '\s+', ' ', 'g') as t
        from jsonb_array_elements(case when jsonb_typeof(p_options) = 'array' then p_options else '[]'::jsonb end) o
      ) options
    ), ''),
    coalesce((
      select string_agg(regexp_replace(btrim(p ->> 'prompt', E' \t\r\n'), '\s+', ' ', 'g'), E'\x1e' order by n)
      from jsonb_array_elements(case when jsonb_typeof(p_parts) = 'array' then p_parts else '[]'::jsonb end) with ordinality as e(p, n)
    ), ''),
    coalesce(array_to_string(p_images, ','), '')
  ))
$$;

alter table question_templates
  add column if not exists content_key text
  generated always as (public.question_content_key(prompt_template, options_schema, parts, image_paths)) stored;

-- Copies already in a bank: keep the one on a paper, otherwise the oldest. A copy that is itself on a paper is never
-- deleted; if two of the same are both on papers the index below fails and nothing here is applied.
delete from question_templates q
using (
  select id, row_number() over (
    partition by household_id, content_key
    order by exists (select 1 from assessment_items i where i.question_template_id = t.id) desc, created_at, id
  ) as copy
  from question_templates t
) ranked
where ranked.id = q.id
  and ranked.copy > 1
  and not exists (select 1 from assessment_items i where i.question_template_id = q.id);

create unique index if not exists question_templates_content_key on question_templates (household_id, content_key);

create or replace function public.question_content_keys(p_rows jsonb)
returns table (row_index int, content_key text)
language sql
immutable
set search_path = public
as $$
  select (n - 1)::int,
    public.question_content_key(
      r ->> 'prompt_template',
      r -> 'options_schema',
      r -> 'parts',
      array(select jsonb_array_elements_text(case when jsonb_typeof(r -> 'image_paths') = 'array' then r -> 'image_paths' else '[]'::jsonb end))
    )
  from jsonb_array_elements(p_rows) with ordinality as e(r, n)
$$;

revoke all on function public.question_content_keys(jsonb) from public, anon;
grant execute on function public.question_content_keys(jsonb) to authenticated, service_role;

create or replace function public.question_answer(p_question_id uuid)
returns table (model_answer text, mark_scheme text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_question question_templates%rowtype;
begin
  select * into v_question
  from question_templates
  where id = p_question_id and household_id = public.current_household_id() and question_type <> 'MCQ';
  if not found then
    raise exception 'That question is not available.' using errcode = 'P0002';
  end if;

  if not public.is_household_staff() and exists (
    select 1 from assessment_items i
    where i.question_template_id = p_question_id
      and not exists (
        select 1 from assessment_sittings s
        where s.assessment_id = i.assessment_id and s.student_id = public.current_profile_id() and s.submitted_at is not null
      )
  ) then
    raise exception 'That question is on a paper you have not sat yet.' using errcode = '42501';
  end if;

  return query select v_question.model_answer, v_question.mark_scheme_rubric;
end;
$$;

revoke all on function public.question_answer(uuid) from public, anon;
grant execute on function public.question_answer(uuid) to authenticated;
