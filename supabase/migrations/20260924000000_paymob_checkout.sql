alter table public.billing_checkout_sessions drop constraint if exists billing_checkout_sessions_status_check;
update public.billing_checkout_sessions set status = 'paid' where status = 'completed';
alter table public.billing_checkout_sessions add constraint billing_checkout_sessions_status_check check (status in ('pending', 'paid', 'failed'));

update public.billing_checkout_sessions set paymob_transaction_id = null where paymob_transaction_id like 'unknown_%';
alter table public.billing_checkout_sessions drop constraint if exists billing_checkout_sessions_paymob_transaction_id_unique;
alter table public.billing_checkout_sessions drop constraint if exists billing_checkout_sessions_paymob_transaction_id_key;
create unique index if not exists billing_checkout_sessions_paymob_transaction_id_uidx on public.billing_checkout_sessions (paymob_transaction_id) where paymob_transaction_id is not null;

alter table public.subscriptions add column if not exists current_period_start timestamptz;
alter table public.billing_checkout_sessions add column if not exists paymob_order_id text;
create index if not exists billing_checkout_sessions_paymob_order_id_idx on public.billing_checkout_sessions (paymob_order_id);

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
