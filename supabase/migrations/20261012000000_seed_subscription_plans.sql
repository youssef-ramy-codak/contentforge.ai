-- subscription_plans was defined in init_schema.sql but its seed insert was
-- never applied — the table was empty, which would break any FK insert
-- against it (billing_checkout_sessions.plan_id, subscriptions.plan_id).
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
