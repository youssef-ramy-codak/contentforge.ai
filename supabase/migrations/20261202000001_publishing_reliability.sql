-- Durable per-target state and audit events for the first-party publisher.
-- Existing publishing table columns are preserved; this migration is additive.

alter table public.publishing_posts
  add column first_comment_text text;

alter table public.post_platform_targets
  add column attempt_id uuid,
  add column external_comment_id text,
  add column comment_pending boolean not null default false,
  add column unknown_reason text;

alter table public.publishing_jobs
  add column lease_expires_at timestamptz;

alter table public.post_platform_targets
  drop constraint if exists post_platform_targets_status_check;

alter table public.post_platform_targets
  add constraint post_platform_targets_status_check
  check (status in (
    'pending', 'queued', 'claimed', 'uploading', 'publishing',
    'published', 'commenting', 'done', 'failed', 'unknown', 'needs_reauth'
  ));

create table public.publish_events (
  id uuid primary key default gen_random_uuid(),
  target_id uuid not null references public.post_platform_targets(id) on delete cascade,
  step text not null,
  status text not null,
  request_summary jsonb not null default '{}'::jsonb,
  response_summary jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);

create index publish_events_target_at_idx
  on public.publish_events (target_id, at desc);

alter table public.publish_events enable row level security;

create policy publish_events_select_own
  on public.publish_events for select to authenticated
  using (
    exists (
      select 1
      from public.post_platform_targets target
      join public.publishing_posts post on post.id = target.post_id
      where target.id = publish_events.target_id
        and post.user_id = auth.uid()
    )
  );

grant select on public.publish_events to authenticated;
grant select, insert, update, delete on public.publish_events to service_role;

-- Exactly one due step is claimed per call. SKIP LOCKED makes concurrent
-- workers race safely; stale leases make interrupted invocations recoverable.
create or replace function public.claim_next_publish_job()
returns setof public.publishing_jobs
language plpgsql
security definer
set search_path = public
as $$
declare claimed_job_id uuid;
begin
  select job.id
    into claimed_job_id
  from public.publishing_jobs job
  where job.run_at <= now()
    and job.attempts < job.max_attempts
    and (
      job.status = 'pending'
      or (job.status = 'processing' and job.lease_expires_at < now())
    )
  order by job.run_at, job.created_at
  for update skip locked
  limit 1;

  if claimed_job_id is null then
    return;
  end if;

  return query
  update public.publishing_jobs job
  set status = 'processing',
      attempts = job.attempts + 1,
      locked_at = now(),
      lease_expires_at = now() + interval '5 minutes'
  where job.id = claimed_job_id
  returning job.*;
end;
$$;

revoke all on function public.claim_next_publish_job() from public, anon, authenticated;
grant execute on function public.claim_next_publish_job() to service_role;
