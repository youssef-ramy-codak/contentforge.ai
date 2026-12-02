-- Update subscription_plans with new pricing for Pro and Agency

update public.subscription_plans set monthly_price_cents = 10000, annual_price_cents = 100000
  where id = 'pro';
update public.subscription_plans set monthly_price_cents = 40000, annual_price_cents = 400000
  where id = 'agency';
