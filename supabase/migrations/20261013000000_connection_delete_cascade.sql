-- Disconnecting an account failed with an FK violation whenever the connection
-- had ever been used in a post. Cascade the delete to its targets and jobs.
alter table public.post_platform_targets
  drop constraint post_platform_targets_connection_id_fkey,
  add constraint post_platform_targets_connection_id_fkey
    foreign key (connection_id) references public.platform_connections(id) on delete cascade;

alter table public.publishing_jobs
  drop constraint publishing_jobs_post_platform_target_id_fkey,
  add constraint publishing_jobs_post_platform_target_id_fkey
    foreign key (post_platform_target_id) references public.post_platform_targets(id) on delete cascade;
