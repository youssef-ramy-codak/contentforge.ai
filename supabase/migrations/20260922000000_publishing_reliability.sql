-- Store per-platform export settings (for example TikTok privacy preferences).
alter table public.post_platform_targets
  add column if not exists publish_options jsonb not null default '{}'::jsonb;

-- The publishing worker runs with the server secret key. Explicit grants are
-- required for projects whose public schema privileges were tightened.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.platform_connections to service_role;
grant select, insert, update, delete on table public.publishing_posts to service_role;
grant select, insert, update, delete on table public.post_platform_targets to service_role;
grant select, insert, update, delete on table public.publishing_jobs to service_role;
grant select on table public.platform_connections_safe to service_role;

-- Make abandoned worker claims recoverable. A function timeout can otherwise
-- leave a job in `processing` forever, where the original query cannot see it.
create or replace function public.get_pending_publishing_jobs(limit_count int default 5)
returns table (
  id uuid,
  post_platform_target_id uuid,
  run_at timestamptz,
  attempts int,
  max_attempts int,
  status text,
  locked_at timestamptz,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $func$
  select
    j.id,
    j.post_platform_target_id,
    j.run_at,
    j.attempts,
    j.max_attempts,
    j.status,
    j.locked_at,
    j.created_at
  from public.publishing_jobs j
  where
    (j.status = 'pending' and j.run_at <= now())
    or (
      j.status = 'processing'
      and (j.locked_at is null or j.locked_at < now() - interval '10 minutes')
    )
  order by j.run_at asc
  limit greatest(1, least(limit_count, 50));
$func$;

create or replace function public.lock_publishing_job(job_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $func$
  update public.publishing_jobs
  set
    attempts = attempts + case when status = 'processing' then 1 else 0 end,
    status = 'processing',
    locked_at = now()
  where id = job_id
    and (
      (status = 'pending' and run_at <= now())
      or (
        status = 'processing'
        and (locked_at is null or locked_at < now() - interval '10 minutes')
      )
    )
  returning true;
$func$;

revoke all on function public.get_pending_publishing_jobs(int) from public, anon, authenticated;
revoke all on function public.lock_publishing_job(uuid) from public, anon, authenticated;
grant execute on function public.get_pending_publishing_jobs(int) to service_role;
grant execute on function public.lock_publishing_job(uuid) to service_role;
