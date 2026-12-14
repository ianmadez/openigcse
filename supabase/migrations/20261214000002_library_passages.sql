-- Stage B (teaching plan): textbook passages matched to syllabus objectives.
-- Books are extracted and searched locally (raw-library/, never uploaded whole); only the passages chosen for each
-- objective land here, so the database stays small. Household-scoped like every other private row.
create table if not exists objective_passages (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  objective_id uuid not null references learning_objectives (id) on delete cascade,
  book_sha256 text not null,
  book_title text not null,
  book_category text not null check (book_category in ('textbooks', 'workbooks', 'notes', 'guides', 'other')),
  is_main_book boolean not null default false,
  page_start int not null check (page_start > 0),
  page_end int not null check (page_end >= page_start),
  heading text,
  excerpt text not null,
  rank smallint not null default 0,
  score real,
  -- suggested: from the matcher; confirmed: checked in a session; pinned/hidden: a parent's choice.
  status text not null default 'suggested' check (status in ('suggested', 'confirmed', 'pinned', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, objective_id, book_sha256, page_start)
);

create index if not exists objective_passages_lookup
  on objective_passages (household_id, objective_id, status, rank);

alter table objective_passages enable row level security;

-- Everyone in the household reads their passages; the learner never sees hidden ones.
drop policy if exists objective_passages_select on objective_passages;
create policy objective_passages_select on objective_passages
  for select to authenticated
  using (
    household_id = public.current_household_id()
    and (
      status <> 'hidden'
      or exists (select 1 from profiles p where p.id = public.current_profile_id() and p.role <> 'student')
    )
  );

-- Only a parent changes a passage (pin, hide, reorder). Inserts come from the import script.
drop policy if exists objective_passages_update on objective_passages;
create policy objective_passages_update on objective_passages
  for update to authenticated
  using (
    household_id = public.current_household_id()
    and exists (select 1 from profiles p where p.id = public.current_profile_id() and p.role <> 'student')
  )
  with check (household_id = public.current_household_id());
