-- A household saved "Tanzania" as its time zone, which Postgres and Intl both reject (Live crashed,
-- and the heartbeat's "at time zone" would fail). Map it, reset anything else unknown to UTC, and
-- refuse unknown zones from now on.
update households set timezone = 'Africa/Dar_es_Salaam' where timezone ilike 'tanzania';
update households set timezone = 'UTC'
 where timezone is not null and timezone not in (select name from pg_timezone_names);

create or replace function public.valid_timezone(p text) returns boolean
language sql stable as $$ select p is null or exists (select 1 from pg_timezone_names where name = p) $$;

create or replace function public.households_check_timezone() returns trigger
language plpgsql as $$
begin
  if not public.valid_timezone(new.timezone) then
    raise exception 'Unknown time zone: %', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists households_check_timezone on households;
create trigger households_check_timezone before insert or update of timezone on households
  for each row execute function public.households_check_timezone();
