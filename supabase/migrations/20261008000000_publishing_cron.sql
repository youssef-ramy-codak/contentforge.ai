-- Run the publishing worker every minute from Postgres.
--
-- Vercel's Hobby plan only allows one cron run per day, which left scheduled
-- posts sitting in publishing_jobs for up to 24 hours past their run_at.
-- pg_cron + pg_net call the same worker endpoint on a one-minute cadence, so
-- the schedule a user picks is the time the post actually goes out.
--
-- Prerequisite (run once, not stored in git):
--   select vault.create_secret('https://contentforge-weld.vercel.app', 'contentforge_app_url');
--   select vault.create_secret('<CRON_SECRET>', 'contentforge_cron_secret');
-- The worker rejects any request whose bearer token is not CRON_SECRET.

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- Re-running this migration must not stack duplicate schedules.
select cron.unschedule('contentforge-publishing-worker')
where exists (
  select 1 from cron.job where jobname = 'contentforge-publishing-worker'
);

select cron.schedule(
  'contentforge-publishing-worker',
  '* * * * *',
  $job$
  select net.http_get(
    url := (
      select decrypted_secret from vault.decrypted_secrets
      where name = 'contentforge_app_url'
    ) || '/api/publishing/process-jobs',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets
        where name = 'contentforge_cron_secret'
      )
    ),
    -- Stay under the worker's own budget so a slow run cannot pile up.
    timeout_milliseconds := 55000
  );
  $job$
);
