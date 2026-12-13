-- Runs the period-start reminders every five minutes from Supabase (Vercel Hobby only allows
-- daily schedules). pg_cron fires, pg_net calls the app's endpoint with the shared secret.
-- The secret and the URL live in Vault, never in this file. Set them once per project:
--   select vault.create_secret('<same value as CRON_SECRET in Vercel>', 'cron_secret');
--   select vault.create_secret('https://openigcse.vercel.app', 'app_url');
-- Until both exist the job does nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.run_period_reminders()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text;
  v_url text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';
  if v_secret is null or v_url is null then
    return;
  end if;
  perform net.http_get(
    url := v_url || '/api/cron/period-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.run_period_reminders() from public, anon, authenticated;

select cron.unschedule('period-reminders') where exists (select 1 from cron.job where jobname = 'period-reminders');
select cron.schedule('period-reminders', '*/5 * * * *', 'select public.run_period_reminders()');
