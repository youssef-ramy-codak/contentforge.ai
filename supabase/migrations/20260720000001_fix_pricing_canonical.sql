-- Fix pricing to match canonical prices (Pro: 299/2990 EGP, Agency: 799/7990 EGP)
-- This reverts the incorrect pricing from 20260718000001_update_pricing.sql
-- Source of truth: subscription_plans table in Supabase

update public.subscription_plans 
set monthly_price_cents = 29900, annual_price_cents = 299000
where id = 'pro';

update public.subscription_plans 
set monthly_price_cents = 79900, annual_price_cents = 799000
where id = 'agency';
