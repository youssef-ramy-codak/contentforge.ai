-- =============================================================================
-- Fix: user_providers.provider CHECK constraint mismatch
-- =============================================================================
-- Problem:
--   The original schema (20260717000000_init_schema.sql) constrained provider
--   to 'openai','gemini','claude','grok','groq','openrouter','deepseek',
--   'mistral','together'.
--
--   The application code sends different identifiers. Verified via grep across
--   the whole codebase — every place that produces a provider value:
--     - lib/constants.ts                AI_PROVIDERS: "google-gemini", "anthropic"
--     - providers/gemini/client.ts      id: "google-gemini"
--     - providers/claude/client.ts      id: "anthropic"
--     - app/(dashboard)/dashboard/providers/page.tsx (dropdown options)
--     - app/(dashboard)/dashboard/setup-guide/page.tsx (guide cards)
--     - scripts/providers.test.ts (provider registry assertions)
--
--   Result: saving a Gemini or Claude API key violated the CHECK constraint
--   and failed with a 500 from POST /api/providers.
--
-- Fix strategy:
--   PostgreSQL auto-generates a name like "user_providers_provider_check"
--   for an inline CHECK, so a fixed constraint name lookup is fragile.
--   This migration is IDEMPOTENT and data-driven: it finds every CHECK
--   constraint on this table whose validated value list is the legacy one
--   (missing 'google-gemini'/'anthropic') and drops it, normalizes any legacy
--   rows, then installs the corrected constraint.
--
--   ORDERING MATTERS: the normalization UPDATEs MUST run BEFORE the
--   ADD CONSTRAINT — ADD validates all existing rows, so legacy 'gemini'/
--   'claude' rows would make the migration itself fail if left in place.
--
--   Matches all 9 identifiers the code actually sends:
--     openai, google-gemini, anthropic, grok, groq,
--     openrouter, deepseek, mistral, together
-- =============================================================================

-- 1) Drop any legacy/broken provider CHECK constraint (matched by definition
--    content, not by name — inline CHECK names are auto-generated).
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

-- 2) Normalize legacy rows BEFORE adding the corrected constraint
--    (ADD CONSTRAINT validates existing rows — doing this after would make
--    the migration fail on databases containing 'gemini'/'claude' rows).
UPDATE public.user_providers SET provider = 'google-gemini' WHERE provider = 'gemini';
UPDATE public.user_providers SET provider = 'anthropic'    WHERE provider = 'claude';

-- 3) Install the corrected constraint (idempotent — no-op if already present).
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

-- 4) Verification guard: fails the migration loudly if the corrected
--    constraint is absent (surfaces a broken apply instead of silently
--    leaving the bug in place).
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
    RAISE EXCEPTION 'MIGRATION FAILED: corrected provider CHECK constraint is missing';
  END IF;
END $$;
