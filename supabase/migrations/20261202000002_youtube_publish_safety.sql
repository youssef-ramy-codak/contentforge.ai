-- Resumable YouTube upload checkpoints and atomic target/event transitions.
-- Additive only: preserve all existing publishing-table columns.

alter table public.post_platform_targets
  add column if not exists upload_session_encrypted text,
  add column if not exists upload_offset bigint not null default 0,
  add column if not exists upload_total_bytes bigint,
  add column if not exists upload_mime_type text;

-- One-time, server-side OAuth state with a PKCE verifier. The verifier is
-- encrypted at rest and the callback consumes the hashed state atomically.
create table if not exists public.publish_oauth_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null,
  state_hash text not null unique,
  code_verifier_encrypted text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.publish_oauth_states enable row level security;
create policy publish_oauth_states_select_own
  on public.publish_oauth_states for select to authenticated
  using (auth.uid() = user_id);
revoke all on public.publish_oauth_states from anon, authenticated;
grant select, insert, update, delete on public.publish_oauth_states to service_role;

create or replace function public.consume_publish_oauth_state(p_state_hash text, p_platform text)
returns table (user_id uuid, code_verifier_encrypted text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.publish_oauth_states state
  set consumed_at = now()
  where state.state_hash = p_state_hash
    and state.platform = p_platform
    and state.consumed_at is null
    and state.expires_at > now()
  returning state.user_id, state.code_verifier_encrypted;
end;
$$;

revoke all on function public.consume_publish_oauth_state(text, text) from public, anon, authenticated;
grant execute on function public.consume_publish_oauth_state(text, text) to service_role;

create or replace function public.claim_publish_job(p_job_id uuid default null)
returns setof public.publishing_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job_id uuid;
begin
  select job.id into v_job_id
  from public.publishing_jobs job
  where (p_job_id is null or job.id = p_job_id)
    and job.run_at <= now()
    and job.attempts < job.max_attempts
    and (
      job.status = 'pending'
      or (job.status = 'processing' and job.lease_expires_at < now())
    )
  order by job.run_at, job.created_at
  for update skip locked
  limit 1;

  if v_job_id is null then
    return;
  end if;

  return query
  update public.publishing_jobs job
  set status = 'processing',
      locked_at = now(),
      lease_expires_at = now() + interval '5 minutes'
  where job.id = v_job_id
  returning job.*;
end;
$$;

create or replace function public.claim_next_publish_job()
returns setof public.publishing_jobs
language sql
security definer
set search_path = public
as $$
  select * from public.claim_publish_job(null);
$$;

create or replace function public.transition_publish_target(
  p_target_id uuid,
  p_expected_statuses text[],
  p_next_status text,
  p_fields jsonb,
  p_step text,
  p_event_status text,
  p_request_summary jsonb default '{}'::jsonb,
  p_response_summary jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer;
begin
  if p_fields - array[
    'attempt_id', 'platform_post_id', 'platform_post_url', 'error_message',
    'published_at', 'external_comment_id', 'comment_pending', 'unknown_reason',
    'upload_session_encrypted', 'upload_offset', 'upload_total_bytes',
    'upload_mime_type', 'retry_count'
  ]::text[] <> '{}'::jsonb then
    raise exception 'Unsupported publish target field';
  end if;

  update public.post_platform_targets target
  set status = p_next_status,
      attempt_id = case when p_fields ? 'attempt_id' then (p_fields->>'attempt_id')::uuid else target.attempt_id end,
      platform_post_id = case when p_fields ? 'platform_post_id' then p_fields->>'platform_post_id' else target.platform_post_id end,
      platform_post_url = case when p_fields ? 'platform_post_url' then p_fields->>'platform_post_url' else target.platform_post_url end,
      error_message = case when p_fields ? 'error_message' then p_fields->>'error_message' else target.error_message end,
      published_at = case when p_fields ? 'published_at' then (p_fields->>'published_at')::timestamptz else target.published_at end,
      external_comment_id = case when p_fields ? 'external_comment_id' then p_fields->>'external_comment_id' else target.external_comment_id end,
      comment_pending = case when p_fields ? 'comment_pending' then (p_fields->>'comment_pending')::boolean else target.comment_pending end,
      unknown_reason = case when p_fields ? 'unknown_reason' then p_fields->>'unknown_reason' else target.unknown_reason end,
      upload_session_encrypted = case when p_fields ? 'upload_session_encrypted' then p_fields->>'upload_session_encrypted' else target.upload_session_encrypted end,
      upload_offset = case when p_fields ? 'upload_offset' then (p_fields->>'upload_offset')::bigint else target.upload_offset end,
      upload_total_bytes = case when p_fields ? 'upload_total_bytes' then (p_fields->>'upload_total_bytes')::bigint else target.upload_total_bytes end,
      upload_mime_type = case when p_fields ? 'upload_mime_type' then p_fields->>'upload_mime_type' else target.upload_mime_type end,
      retry_count = case when p_fields ? 'retry_count' then (p_fields->>'retry_count')::integer else target.retry_count end
  where target.id = p_target_id
    and target.status = any(p_expected_statuses);

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return false;
  end if;

  insert into public.publish_events (
    target_id, step, status, request_summary, response_summary
  ) values (
    p_target_id, p_step, p_event_status,
    coalesce(p_request_summary, '{}'::jsonb),
    coalesce(p_response_summary, '{}'::jsonb)
  );
  return true;
end;
$$;

revoke all on function public.claim_publish_job(uuid) from public, anon, authenticated;
revoke all on function public.claim_next_publish_job() from public, anon, authenticated;
revoke all on function public.transition_publish_target(uuid, text[], text, jsonb, text, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.claim_publish_job(uuid) to service_role;
grant execute on function public.claim_next_publish_job() to service_role;
grant execute on function public.transition_publish_target(uuid, text[], text, jsonb, text, text, jsonb, jsonb)
  to service_role;
