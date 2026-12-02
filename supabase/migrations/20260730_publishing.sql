-- ContentForge Phase: Publishing Hub
-- Tables: platform_connections, publishing_posts, post_platform_targets, publishing_jobs

-- ---------------------------------------------------------------------------
-- platform_connections
-- ---------------------------------------------------------------------------
create table if not exists public.platform_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('instagram','facebook','tiktok','youtube','linkedin')),
  platform_account_id text not null,
  platform_account_name text,
  platform_account_avatar_url text,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  scopes text[],
  status text not null default 'active' check (status in ('active','expired','revoked','error')),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, platform, platform_account_id)
);

create index if not exists platform_connections_user_id_idx
  on public.platform_connections (user_id);

create index if not exists platform_connections_user_platform_idx
  on public.platform_connections (user_id, platform);

alter table public.platform_connections enable row level security;

create policy "platform_connections_select_own"
  on public.platform_connections for select
  using (auth.uid() = user_id);

create policy "platform_connections_insert_own"
  on public.platform_connections for insert
  with check (auth.uid() = user_id);

create policy "platform_connections_update_own"
  on public.platform_connections for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "platform_connections_delete_own"
  on public.platform_connections for delete
  using (auth.uid() = user_id);

drop trigger if exists platform_connections_set_updated_at on public.platform_connections;
create trigger platform_connections_set_updated_at
  before update on public.platform_connections
  for each row execute function public.set_updated_at();

-- Safe client-facing view (no encrypted tokens)
create or replace view public.platform_connections_safe
with (security_invoker = true)
as
select
  id,
  user_id,
  platform,
  platform_account_id,
  platform_account_name,
  platform_account_avatar_url,
  scopes,
  status,
  last_error,
  token_expires_at,
  created_at,
  updated_at
from public.platform_connections;

grant select on public.platform_connections_safe to authenticated;
-- ---------------------------------------------------------------------------
-- publishing_posts (one post = one logical piece of content)
-- ---------------------------------------------------------------------------
create table if not exists public.publishing_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text,
  media_type text check (media_type in ('image','video','carousel','text_only')),
  base_caption text,
  status text not null default 'draft' check (status in ('draft','scheduled','publishing','published','partially_failed','failed')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists publishing_posts_user_id_idx
  on public.publishing_posts (user_id);

create index if not exists publishing_posts_user_status_idx
  on public.publishing_posts (user_id, status);

create index if not exists publishing_posts_scheduled_at_idx
  on public.publishing_posts (scheduled_at)
  where scheduled_at is not null;

alter table public.publishing_posts enable row level security;

create policy "publishing_posts_select_own"
  on public.publishing_posts for select
  using (auth.uid() = user_id);

create policy "publishing_posts_insert_own"
  on public.publishing_posts for insert
  with check (auth.uid() = user_id);

create policy "publishing_posts_update_own"
  on public.publishing_posts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "publishing_posts_delete_own"
  on public.publishing_posts for delete
  using (auth.uid() = user_id);

drop trigger if exists publishing_posts_set_updated_at on public.publishing_posts;
create trigger publishing_posts_set_updated_at
  before update on public.publishing_posts
  for each row execute function public.set_updated_at();
-- ---------------------------------------------------------------------------
-- post_platform_targets (per-platform targeting for each post)
-- ---------------------------------------------------------------------------
create table if not exists public.post_platform_targets (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.publishing_posts(id) on delete cascade,
  connection_id uuid not null references public.platform_connections(id),
  platform text not null,
  custom_caption text,
  status text not null default 'pending' check (status in ('pending','queued','publishing','published','failed')),
  platform_post_id text,
  platform_post_url text,
  error_message text,
  retry_count int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists post_platform_targets_post_id_idx
  on public.post_platform_targets (post_id);

create index if not exists post_platform_targets_connection_id_idx
  on public.post_platform_targets (connection_id);

create index if not exists post_platform_targets_status_idx
  on public.post_platform_targets (status);

alter table public.post_platform_targets enable row level security;

create policy "post_platform_targets_select_own"
  on public.post_platform_targets for select
  using (
    exists (
      select 1 from public.publishing_posts p
      where p.id = post_platform_targets.post_id and p.user_id = auth.uid()
    )
  );

create policy "post_platform_targets_insert_own"
  on public.post_platform_targets for insert
  with check (
    exists (
      select 1 from public.publishing_posts p
      where p.id = post_id and p.user_id = auth.uid()
    )
  );

create policy "post_platform_targets_update_own"
  on public.post_platform_targets for update
  using (
    exists (
      select 1 from public.publishing_posts p
      where p.id = post_platform_targets.post_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.publishing_posts p
      where p.id = post_platform_targets.post_id and p.user_id = auth.uid()
    )
  );

create policy "post_platform_targets_delete_own"
  on public.post_platform_targets for delete
  using (
    exists (
      select 1 from public.publishing_posts p
      where p.id = post_platform_targets.post_id and p.user_id = auth.uid()
    )
  );
-- ---------------------------------------------------------------------------
-- publishing_jobs (DB-backed queue for scheduled/immediate publishing)
-- ---------------------------------------------------------------------------
create table if not exists public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  post_platform_target_id uuid not null references public.post_platform_targets(id),
  run_at timestamptz not null default now(),
  attempts int not null default 0,
  max_attempts int not null default 3,
  status text not null default 'pending' check (status in ('pending','processing','done','failed')),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists publishing_jobs_status_run_at_idx
  on public.publishing_jobs (status, run_at)
  where status = 'pending';

create index if not exists publishing_jobs_post_platform_target_idx
  on public.publishing_jobs (post_platform_target_id);

alter table public.publishing_jobs enable row level security;

create policy "publishing_jobs_select_own"
  on public.publishing_jobs for select
  using (
    exists (
      select 1 from public.post_platform_targets pt
      join public.publishing_posts p on p.id = pt.post_id
      where pt.id = publishing_jobs.post_platform_target_id and p.user_id = auth.uid()
    )
  );

-- No insert/update/delete policies for authenticated; service_role only.
-- ---------------------------------------------------------------------------
-- Helper: get pending publishing jobs (for cron-based processor)
-- ---------------------------------------------------------------------------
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
  where j.status = 'pending'
    and j.run_at <= now()
    and (j.locked_at is null or j.locked_at < now() - interval '5 minutes')
  order by j.run_at asc
  limit limit_count
  for update skip locked;
$func$;

-- ---------------------------------------------------------------------------
-- Helper: lock a publishing job for processing
-- ---------------------------------------------------------------------------
create or replace function public.lock_publishing_job(job_id uuid)
returns boolean
language sql
security definer
as $func$
  update public.publishing_jobs
  set status = 'processing', locked_at = now()
  where id = job_id and status = 'pending'
  returning true;
$func$;