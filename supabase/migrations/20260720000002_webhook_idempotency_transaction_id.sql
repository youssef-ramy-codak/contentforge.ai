-- Add UNIQUE constraint on paymob_transaction_id for webhook idempotency
-- This ensures duplicate webhook deliveries with the same transaction_id are rejected

-- First, handle any existing NULL values to allow the constraint
update public.billing_checkout_sessions 
set paymob_transaction_id = 'unknown_' || id::text 
where paymob_transaction_id is null;

-- Add UNIQUE constraint
alter table public.billing_checkout_sessions 
add constraint billing_checkout_sessions_paymob_transaction_id_unique 
unique (paymob_transaction_id);
