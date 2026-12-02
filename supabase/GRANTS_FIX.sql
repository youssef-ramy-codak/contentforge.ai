-- ContentForge: privileges only (safe to re-run)
-- Do NOT re-run APPLY_NOW.sql — schema already exists.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.user_providers to authenticated, service_role;
grant select, insert, update, delete on public.conversations to authenticated, service_role;
grant select, insert, update, delete on public.messages to authenticated, service_role;
grant select, insert, update, delete on public.favorites to authenticated, service_role;
grant select, insert, update, delete on public.subscriptions to authenticated, service_role;
grant select, insert, update, delete on public.billing_checkout_sessions to service_role;
grant select, insert, update, delete on public.usage_counters to authenticated, service_role;

grant select on public.subscription_plans to anon, authenticated, service_role;
grant select, insert, update, delete on public.subscription_plans to service_role;

grant select on public.user_providers_safe to authenticated, service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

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

select 'profiles' as name, count(*)::int as rows from public.profiles
union all
select 'user_providers', count(*)::int from public.user_providers
union all
select 'subscription_plans', count(*)::int from public.subscription_plans;
