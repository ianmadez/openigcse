-- Teaching notes per objective (teaching plan, Stage A). Written in Claude Code sessions, imported by script, shown to
-- the learner labelled Draft until a parent approves them. Household-scoped like the question bank.
create table if not exists lesson_notes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  objective_id uuid not null references learning_objectives (id) on delete cascade,
  summary text not null,
  blocks jsonb not null,
  sources jsonb not null default '[]',
  status text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid references profiles (id) on delete set null,
  approved_at timestamptz,
  input_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, objective_id)
);

alter table lesson_notes enable row level security;

drop policy if exists lesson_notes_select on lesson_notes;
create policy lesson_notes_select on lesson_notes
  for select to authenticated
  using (household_id = public.current_household_id());

-- Only a parent approves or returns a note to draft.
drop policy if exists lesson_notes_update on lesson_notes;
create policy lesson_notes_update on lesson_notes
  for update to authenticated
  using (
    household_id = public.current_household_id()
    and exists (select 1 from profiles p where p.id = public.current_profile_id() and p.role <> 'student')
  )
  with check (household_id = public.current_household_id());
