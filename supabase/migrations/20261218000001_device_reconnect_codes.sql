-- A standing six-digit code per paired device, so a learner signed out on the same device can get back in without the
-- parent pairing again. Kept out of `devices` because the learner can read that table; only a parent reads this one.
create table if not exists device_reconnect_codes (
  device_id uuid primary key references devices (id) on delete cascade,
  household_id uuid not null references households (id) on delete cascade,
  code text not null check (code ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now()
);

create index if not exists device_reconnect_codes_code on device_reconnect_codes (code);

alter table device_reconnect_codes enable row level security;

drop policy if exists device_reconnect_codes_parent_read on device_reconnect_codes;
create policy device_reconnect_codes_parent_read on device_reconnect_codes
  for select to authenticated
  using (
    household_id = public.current_household_id()
    and exists (select 1 from profiles p where p.id = public.current_profile_id() and p.role <> 'student')
  );
