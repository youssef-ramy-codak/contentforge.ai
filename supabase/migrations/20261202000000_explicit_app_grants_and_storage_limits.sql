-- Make the repository's documented app-role grants independent of Supabase
-- dashboard defaults, and constrain uploaded publishing media.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.user_providers to authenticated, service_role;
grant select, insert, update, delete on public.conversations to authenticated, service_role;
grant select, insert, update, delete on public.messages to authenticated, service_role;
grant select, insert, update, delete on public.favorites to authenticated, service_role;
grant select on public.subscription_plans to anon, authenticated, service_role;
grant select, insert, update, delete on public.subscription_plans to service_role;
grant select, insert, update, delete on public.subscriptions to authenticated, service_role;
grant select, insert, update, delete on public.billing_checkout_sessions to service_role;
grant select, insert, update, delete on public.usage_counters to authenticated, service_role;
grant select, insert, update, delete on public.platform_connections to authenticated, service_role;
grant select, insert, update, delete on public.publishing_posts to authenticated, service_role;
grant select, insert, update, delete on public.post_platform_targets to authenticated, service_role;
grant select, insert, update, delete on public.publishing_jobs to service_role;

grant select on public.user_providers_safe to authenticated, service_role;
grant select on public.platform_connections_safe to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

update storage.buckets
set file_size_limit = 1073741824,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'
    ]
where id = 'publishing-media';
