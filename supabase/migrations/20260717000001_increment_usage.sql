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
