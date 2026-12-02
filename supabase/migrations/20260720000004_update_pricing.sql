update public.subscription_plans
set monthly_price_cents = 29900,
    annual_price_cents = 299000
where id = 'pro';

update public.subscription_plans
set monthly_price_cents = 79900,
    annual_price_cents = 799000
where id = 'agency';
