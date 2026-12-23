-- Problem reports kept in the app, so both sides can see what is open and what is resolved.
-- The email copy still goes out from the form; the reply address is not stored here.
create table if not exists problem_reports (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  reporter_id uuid references profiles (id) on delete set null,
  category text not null check (char_length(category) between 1 and 60),
  summary text not null check (char_length(summary) between 1 and 140),
  details text not null check (char_length(details) between 1 and 4000),
  page text check (char_length(page) <= 300),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check ((status = 'resolved') = (resolved_at is not null))
);

create index if not exists problem_reports_household_idx on problem_reports (household_id, status, created_at);

alter table problem_reports enable row level security;

-- Column grants: a reporter cannot back-date or pre-resolve a report, and nobody can rewrite one.
revoke all on problem_reports from anon, authenticated;
grant select on problem_reports to authenticated;
grant insert (id, household_id, reporter_id, category, summary, details, page) on problem_reports to authenticated;
grant update (status, resolved_at) on problem_reports to authenticated;

drop policy if exists problem_reports_read on problem_reports;
create policy problem_reports_read on problem_reports
  for select to authenticated
  using (household_id = public.current_household_id());

drop policy if exists problem_reports_insert on problem_reports;
create policy problem_reports_insert on problem_reports
  for insert to authenticated
  with check (household_id = public.current_household_id() and reporter_id = public.current_profile_id());

drop policy if exists problem_reports_parent_update on problem_reports;
create policy problem_reports_parent_update on problem_reports
  for update to authenticated
  using (household_id = public.current_household_id() and public.is_household_staff())
  with check (household_id = public.current_household_id() and public.is_household_staff());
