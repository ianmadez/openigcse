-- Feature 3 (teaching plan): single past-paper questions split from the library, linked to objectives and shown in
-- the lesson's Try step. Images live in the private `library` bucket under <household>/q/. Household-scoped.
create table if not exists exam_questions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  objective_id uuid not null references learning_objectives (id) on delete cascade,
  question_key text not null,
  source_title text not null,
  paper_ref text,
  question_number int,
  marks int,
  image_paths text[] not null default '{}',
  question_text text,
  rank smallint not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (household_id, objective_id, question_key)
);

create index if not exists exam_questions_lookup on exam_questions (household_id, objective_id, hidden, rank);

alter table exam_questions enable row level security;

drop policy if exists exam_questions_select on exam_questions;
create policy exam_questions_select on exam_questions
  for select to authenticated
  using (household_id = public.current_household_id());

drop policy if exists exam_questions_update on exam_questions;
create policy exam_questions_update on exam_questions
  for update to authenticated
  using (
    household_id = public.current_household_id()
    and exists (select 1 from profiles p where p.id = public.current_profile_id() and p.role <> 'student')
  )
  with check (household_id = public.current_household_id());
