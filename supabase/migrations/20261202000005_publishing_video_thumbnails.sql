-- Track custom-thumbnail processing independently from whether the post itself
-- succeeded. A thumbnail failure must never rewrite a successful post as failed.
alter table public.post_platform_targets
  add column thumbnail_status text not null default 'not_requested',
  add column thumbnail_error text;

alter table public.post_platform_targets
  add constraint post_platform_targets_thumbnail_status_check
  check (thumbnail_status in ('not_requested', 'pending', 'processing', 'succeeded', 'failed'));

-- Keep thumbnail state updates in the same compare-and-set transaction as the
-- publishing event. This migration runs after the initial transition RPC.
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
    'upload_mime_type', 'retry_count', 'thumbnail_status', 'thumbnail_error'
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
      retry_count = case when p_fields ? 'retry_count' then (p_fields->>'retry_count')::integer else target.retry_count end,
      thumbnail_status = case when p_fields ? 'thumbnail_status' then p_fields->>'thumbnail_status' else target.thumbnail_status end,
      thumbnail_error = case when p_fields ? 'thumbnail_error' then p_fields->>'thumbnail_error' else target.thumbnail_error end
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
