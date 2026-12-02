-- Add Threads to the existing publishing account/target vocabulary. Keep all
-- prior platforms and columns intact.
alter table public.platform_connections
  drop constraint if exists platform_connections_platform_check;
alter table public.platform_connections
  add constraint platform_connections_platform_check
  check (platform in ('instagram', 'facebook', 'threads', 'tiktok', 'youtube', 'linkedin'));

alter table public.post_platform_targets
  drop constraint if exists post_platform_targets_platform_check;
alter table public.post_platform_targets
  add constraint post_platform_targets_platform_check
  check (platform in ('instagram', 'facebook', 'threads', 'tiktok', 'youtube', 'linkedin'));
