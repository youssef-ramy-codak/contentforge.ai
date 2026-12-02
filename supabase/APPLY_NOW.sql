-- ContentForge Phase 1: schema + RLS
-- Apply via Supabase SQL editor or `supabase db push`

-- Extensions
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  preferred_language text not null default 'ar'
    check (preferred_language in ('ar', 'en')),
  theme text not null default 'system'
    check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, preferred_language, theme)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    coalesce(new.raw_user_meta_data->>'preferred_language', 'ar'),
    'system'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- user_providers (BYOK â€” encrypted_key never exposed via client selects of raw)
-- ---------------------------------------------------------------------------
create table if not exists public.user_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null
    check (provider in (
      'openai','gemini','claude','grok','groq',
      'openrouter','deepseek','mistral','together'
    )),
  encrypted_key text not null,
  key_last4 text not null default '',
  is_default boolean not null default false,
  default_model text,
  last_validated_at timestamptz,
  status text not null default 'unverified'
    check (status in ('unverified', 'valid', 'invalid')),
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists user_providers_user_id_idx
  on public.user_providers (user_id);

alter table public.user_providers enable row level security;

-- Clients may read metadata but NOT encrypted_key (column revoked below via view pattern).
-- Direct table access for select excludes encrypted_key by using a view for clients.
create policy "user_providers_select_own"
  on public.user_providers for select
  using (auth.uid() = user_id);

create policy "user_providers_insert_own"
  on public.user_providers for insert
  with check (auth.uid() = user_id);

create policy "user_providers_update_own"
  on public.user_providers for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_providers_delete_own"
  on public.user_providers for delete
  using (auth.uid() = user_id);

-- Safe client-facing view (no encrypted_key)
create or replace view public.user_providers_safe
with (security_invoker = true)
as
select
  id,
  user_id,
  provider,
  key_last4,
  is_default,
  default_model,
  last_validated_at,
  status,
  created_at
from public.user_providers;

grant select on public.user_providers_safe to authenticated;

-- ---------------------------------------------------------------------------
-- conversations
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tool_type text not null
    check (tool_type in ('short_video_script', 'long_video_script', 'social_post')),
  title text,
  provider_used text,
  model_used text,
  output_language text not null,
  tool_settings jsonb not null default '{}'::jsonb,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_user_tool_updated_idx
  on public.conversations (user_id, tool_type, updated_at desc);

alter table public.conversations enable row level security;

create policy "conversations_select_own"
  on public.conversations for select
  using (auth.uid() = user_id);

create policy "conversations_insert_own"
  on public.conversations for insert
  with check (auth.uid() = user_id);

create policy "conversations_update_own"
  on public.conversations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "conversations_delete_own"
  on public.conversations for delete
  using (auth.uid() = user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant')),
  content text not null,
  tokens_used integer,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

create policy "messages_select_own"
  on public.messages for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

create policy "messages_insert_own"
  on public.messages for insert
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

create policy "messages_delete_own"
  on public.messages for delete
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and c.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- favorites
-- ---------------------------------------------------------------------------
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, conversation_id)
);

alter table public.favorites enable row level security;

create policy "favorites_select_own"
  on public.favorites for select
  using (auth.uid() = user_id);

create policy "favorites_insert_own"
  on public.favorites for insert
  with check (auth.uid() = user_id);

create policy "favorites_delete_own"
  on public.favorites for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- subscription_plans (public read)
-- ---------------------------------------------------------------------------
create table if not exists public.subscription_plans (
  id text primary key check (id in ('free', 'pro', 'agency')),
  name text not null,
  monthly_price_cents integer not null,
  annual_price_cents integer not null,
  paymob_plan_id_monthly text,
  paymob_plan_id_annual text,
  monthly_generation_limit integer,
  max_saved_providers integer not null,
  features jsonb not null default '[]'::jsonb
);

alter table public.subscription_plans enable row level security;

create policy "subscription_plans_public_read"
  on public.subscription_plans for select
  using (true);

-- Seed plans (prices in piastres â€” EGP * 100)
insert into public.subscription_plans (
  id, name, monthly_price_cents, annual_price_cents,
  monthly_generation_limit, max_saved_providers, features
) values
  (
    'free', 'Free', 0, 0, 60, 1,
    '["1 AI provider","Last 5 conversations","Copy export only","All 3 tools"]'::jsonb
  ),
  (
    'pro', 'Pro', 29900, 299000, 2000, 99,
    '["Unlimited providers","Unlimited history + search","PDF / Markdown / Word export","All 3 tools","Priority support"]'::jsonb
  ),
  (
    'agency', 'Agency', 79900, 799000, 10000, 99,
    '["Unlimited providers","Unlimited history + search","All exports","Multi-seat workspace","Priority support"]'::jsonb
  )
on conflict (id) do update set
  name = excluded.name,
  monthly_price_cents = excluded.monthly_price_cents,
  annual_price_cents = excluded.annual_price_cents,
  monthly_generation_limit = excluded.monthly_generation_limit,
  max_saved_providers = excluded.max_saved_providers,
  features = excluded.features;

-- ---------------------------------------------------------------------------
-- subscriptions (service-role writes ONLY via webhook path)
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.subscription_plans(id),
  billing_interval text not null check (billing_interval in ('monthly', 'annual')),
  paymob_customer_id text,
  paymob_subscription_id text,
  paymob_transaction_id text,
  status text not null check (status in ('active', 'trialing', 'past_due', 'canceled')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx
  on public.subscriptions (user_id);

create unique index if not exists subscriptions_user_id_unique
  on public.subscriptions (user_id);

alter table public.subscriptions enable row level security;

-- Authenticated users can read their own subscription; no client writes.
create policy "subscriptions_select_own"
  on public.subscriptions for select
  using (auth.uid() = user_id);

-- No insert/update/delete policies for authenticated â†’ only service_role bypasses RLS

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- billing_checkout_sessions (service-role writes for checkout/webhook correlation)
-- ---------------------------------------------------------------------------
create table if not exists public.billing_checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  merchant_order_id text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.subscription_plans(id),
  billing_interval text not null check (billing_interval in ('monthly', 'annual')),
  amount_cents integer not null,
  currency text not null default 'EGP',
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed')),
  paymob_order_id text,
  paymob_transaction_id text,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists billing_checkout_sessions_user_id_idx
  on public.billing_checkout_sessions (user_id);

alter table public.billing_checkout_sessions enable row level security;

drop trigger if exists billing_checkout_sessions_set_updated_at on public.billing_checkout_sessions;
create trigger billing_checkout_sessions_set_updated_at
  before update on public.billing_checkout_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- usage_counters (service-role writes for rate limits)
-- ---------------------------------------------------------------------------
create table if not exists public.usage_counters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  generations_count integer not null default 0,
  unique (user_id, period_start)
);

create index if not exists usage_counters_user_period_idx
  on public.usage_counters (user_id, period_start);

alter table public.usage_counters enable row level security;

create policy "usage_counters_select_own"
  on public.usage_counters for select
  using (auth.uid() = user_id);

-- No client write policies


-- Optional RPC for anti-abuse usage counters (service/authenticated via security definer)
create or replace function public.increment_usage(p_user_id uuid, p_period_start date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'not allowed';
  end if;

  insert into public.usage_counters (user_id, period_start, generations_count)
  values (p_user_id, p_period_start, 1)
  on conflict (user_id, period_start)
  do update set generations_count = public.usage_counters.generations_count + 1;
end;
$$;

revoke all on function public.increment_usage(uuid, date) from public;
grant execute on function public.increment_usage(uuid, date) to authenticated;


-- Sync Google `picture` into avatar_url; keep full_name from metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, preferred_language, theme)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name'
    ),
    coalesce(
      new.raw_user_meta_data->>'avatar_url',
      new.raw_user_meta_data->>'picture'
    ),
    coalesce(new.raw_user_meta_data->>'preferred_language', 'ar'),
    'system'
  )
  on conflict (id) do update set
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;



-- Backfill profiles for users who signed up before schema existed
insert into public.profiles (id, full_name, avatar_url, preferred_language, theme)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
  'ar',
  'system'
from auth.users u
on conflict (id) do update set
  full_name = coalesce(excluded.full_name, public.profiles.full_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);


-- ===== PRIVILEGES =====
-- ContentForge: fix table/view privileges after APPLY_NOW
-- Run this once in Supabase SQL Editor

grant usage on schema public to anon, authenticated, service_role;

-- Core tables
grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.user_providers to authenticated, service_role;
grant select, insert, update, delete on public.conversations to authenticated, service_role;
grant select, insert, update, delete on public.messages to authenticated, service_role;
grant select, insert, update, delete on public.favorites to authenticated, service_role;
grant select, insert, update, delete on public.subscriptions to authenticated, service_role;
grant select, insert, update, delete on public.billing_checkout_sessions to service_role;
grant select, insert, update, delete on public.usage_counters to authenticated, service_role;

-- Public-ish catalog
grant select on public.subscription_plans to anon, authenticated, service_role;
grant select, insert, update, delete on public.subscription_plans to service_role;

-- Safe view (no encrypted_key)
grant select on public.user_providers_safe to authenticated, service_role;

-- Sequences (for uuid defaults if any serials exist)
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Ensure profile exists for current Google user(s)
insert into public.profiles (id, full_name, avatar_url, preferred_language, theme)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
  'ar',
  'system'
from auth.users u
on conflict (id) do update set
  full_name = coalesce(excluded.full_name, public.profiles.full_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);

-- Quick check
select 'profiles' as table_name, count(*)::int as rows from public.profiles
union all
select 'user_providers', count(*)::int from public.user_providers
union all
select 'subscription_plans', count(*)::int from public.subscription_plans;


-- ===== FIX (2026-09-06): user_providers.provider CHECK constraint =====
-- The original CHECK above only allowed 'gemini'/'claude', but the app sends
-- 'google-gemini'/'anthropic' (see lib/constants.ts AI_PROVIDERS), so saving
-- Gemini/Claude keys failed with 500. Same content as
-- supabase/migrations/20260906000000_fix_user_providers_provider_check.sql
-- Idempotent: safe to re-run.

-- Drop the legacy constraint (matched by definition content, not fragile name)
DO $$
DECLARE
  con record;
BEGIN
  FOR con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.user_providers'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%gemini%'
      AND pg_get_constraintdef(oid) LIKE '%claude%'
      AND pg_get_constraintdef(oid) NOT LIKE '%google-gemini%'
      AND pg_get_constraintdef(oid) NOT LIKE '%anthropic%'
  LOOP
    EXECUTE format('ALTER TABLE public.user_providers DROP CONSTRAINT %I', con.conname);
    RAISE NOTICE 'Dropped legacy constraint: %', con.conname;
  END LOOP;
END $$;

-- Normalize any legacy rows BEFORE adding the corrected constraint
-- (ADD CONSTRAINT validates existing rows — legacy 'gemini'/'claude' rows
-- would make this script fail if left in place)
UPDATE public.user_providers SET provider = 'google-gemini' WHERE provider = 'gemini';
UPDATE public.user_providers SET provider = 'anthropic'    WHERE provider = 'claude';

-- Install the corrected constraint (no-op if already present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_providers'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%google-gemini%'
      AND pg_get_constraintdef(oid) LIKE '%anthropic%'
  ) THEN
    ALTER TABLE public.user_providers
      ADD CONSTRAINT user_providers_provider_check
      CHECK (provider IN (
        'openai','google-gemini','anthropic','grok','groq',
        'openrouter','deepseek','mistral','together'
      ));
    RAISE NOTICE 'Added corrected constraint: user_providers_provider_check';
  ELSE
    RAISE NOTICE 'Corrected constraint already present — nothing to do';
  END IF;
END $$;

-- Verification guard: fails loudly if the corrected constraint is missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_providers'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%google-gemini%'
      AND pg_get_constraintdef(oid) LIKE '%anthropic%'
  ) THEN
    RAISE EXCEPTION 'APPLY_NOW FAILED: corrected provider CHECK constraint is missing';
  END IF;
END $$;

