-- billing_checkout_sessions was defined in the very first migration
-- (20260717000000_init_schema.sql) but was never actually applied to this
-- database — /api/billing/checkout has been failing on every attempt because
-- the insert has no table to write to. This migration creates only the
-- missing piece; every other statement in init_schema.sql already exists.

-- 20260924000000_paymob_checkout.sql silently failed in full (its first
-- statement altered this same missing table), so the column it was supposed
-- to add to subscriptions was never applied either.
alter table public.subscriptions add column if not exists current_period_start timestamptz;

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

-- Applied after this table originally shipped — brings it in line with the
-- rest of the Paymob flow (20260924000000_paymob_checkout.sql already ran
-- against other tables, so re-apply only the parts that touch this table).
alter table public.billing_checkout_sessions add column if not exists paymob_order_id text;
create index if not exists billing_checkout_sessions_paymob_order_id_idx
  on public.billing_checkout_sessions (paymob_order_id);

create unique index if not exists billing_checkout_sessions_paymob_transaction_id_uidx
  on public.billing_checkout_sessions (paymob_transaction_id) where paymob_transaction_id is not null;

grant select, insert, update on table public.billing_checkout_sessions to service_role;

create or replace function public.activate_paymob_checkout(
  p_checkout_session_id uuid,
  p_paymob_transaction_id text,
  p_period_start timestamptz,
  p_period_end timestamptz
)
returns boolean language plpgsql security definer set search_path = public as $$
declare checkout_row public.billing_checkout_sessions%rowtype;
begin
  select * into checkout_row from public.billing_checkout_sessions where id = p_checkout_session_id for update;
  if not found or checkout_row.status <> 'pending' then return false; end if;
  update public.billing_checkout_sessions set status = 'paid', paymob_transaction_id = p_paymob_transaction_id where id = checkout_row.id;
  insert into public.subscriptions (user_id, plan_id, billing_interval, paymob_transaction_id, status, current_period_start, current_period_end)
  values (checkout_row.user_id, checkout_row.plan_id, checkout_row.billing_interval, p_paymob_transaction_id, 'active', p_period_start, p_period_end)
  on conflict (user_id) do update set
    plan_id = excluded.plan_id, billing_interval = excluded.billing_interval,
    paymob_transaction_id = excluded.paymob_transaction_id, status = 'active',
    current_period_start = excluded.current_period_start, current_period_end = excluded.current_period_end,
    updated_at = now();
  return true;
end;
$$;
revoke all on function public.activate_paymob_checkout(uuid, text, timestamptz, timestamptz) from public;
revoke all on function public.activate_paymob_checkout(uuid, text, timestamptz, timestamptz) from anon, authenticated;
grant execute on function public.activate_paymob_checkout(uuid, text, timestamptz, timestamptz) to service_role;
