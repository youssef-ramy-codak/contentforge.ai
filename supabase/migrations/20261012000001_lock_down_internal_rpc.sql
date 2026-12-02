-- Supabase's security advisor flagged these as callable by anon/authenticated
-- via PostgREST RPC. get_pending_publishing_jobs and lock_publishing_job are
-- meant only for the publishing worker (service_role) — exposing them let
-- anyone list every user's pending publishing jobs or force-lock an arbitrary
-- job by id. handle_new_user is a trigger function and should never be invoked
-- directly via RPC. The old rls_auto_enable revoke was removed: that function
-- is not defined in this repository or on a fresh Supabase project.
revoke execute on function public.get_pending_publishing_jobs(integer) from public, anon, authenticated;
grant execute on function public.get_pending_publishing_jobs(integer) to service_role;

revoke execute on function public.lock_publishing_job(uuid) from public, anon, authenticated;
grant execute on function public.lock_publishing_job(uuid) to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Pin search_path on SECURITY DEFINER / trigger functions that lacked it
-- (prevents search_path hijacking — Supabase advisor: function_search_path_mutable).
alter function public.set_updated_at() set search_path = public;
alter function public.get_pending_publishing_jobs(integer) set search_path = public;
alter function public.lock_publishing_job(uuid) set search_path = public;
