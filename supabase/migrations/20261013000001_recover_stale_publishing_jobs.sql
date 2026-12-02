-- A worker killed by the serverless time limit leaves its job in 'processing'
-- forever, because both functions only looked at 'pending' rows. Treat a
-- 'processing' job whose lock is older than 5 minutes as claimable again.
create or replace function public.get_pending_publishing_jobs(limit_count integer default 5)
returns table(id uuid, post_platform_target_id uuid, run_at timestamptz, attempts integer,
              max_attempts integer, status text, locked_at timestamptz, created_at timestamptz)
language sql
security definer
set search_path to 'public'
as $$
  select j.id, j.post_platform_target_id, j.run_at, j.attempts, j.max_attempts,
         j.status, j.locked_at, j.created_at
  from public.publishing_jobs j
  where j.run_at <= now()
    and (
      (j.status = 'pending' and (j.locked_at is null or j.locked_at < now() - interval '5 minutes'))
      or (j.status = 'processing' and j.attempts < j.max_attempts
          and j.locked_at < now() - interval '5 minutes')
    )
  order by j.run_at asc
  limit limit_count
  for update skip locked;
$$;

create or replace function public.lock_publishing_job(job_id uuid)
returns boolean
language sql
security definer
set search_path to 'public'
as $$
  update public.publishing_jobs
  set status = 'processing', locked_at = now(),
      attempts = attempts + (case when status = 'processing' then 1 else 0 end)
  where id = job_id
    and (status = 'pending'
         or (status = 'processing' and attempts < max_attempts
             and locked_at < now() - interval '5 minutes'))
  returning true;
$$;

revoke all on function public.get_pending_publishing_jobs(integer) from public, anon, authenticated;
revoke all on function public.lock_publishing_job(uuid) from public, anon, authenticated;
grant execute on function public.get_pending_publishing_jobs(integer) to service_role;
grant execute on function public.lock_publishing_job(uuid) to service_role;
