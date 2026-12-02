# Supabase migration reconstruction

Status: replacement Supabase project `ubtosyddseunsqfufzzs` is created and
healthy. No old project is used as a schema or data source.
`supabase/baseline/` is absent; the ordered files in `supabase/migrations/` form
the bootstrap history, starting with `20260717000000_init_schema.sql`.

## Provisioning progress

- Local checks passed: `npm run typecheck`, `npm run lint` (warnings only), and
  `npm run build`. `.env.local` is gitignored; the service-role key and database
  password were not found in `.next/static`.
- The signed-in Supabase dashboard shows project `ubtosyddseunsqfufzzs` as
  Healthy in Frankfurt (`eu-central-1`). The dashboard's last applied migration
  is `publishing_reliability`. The local migrations
  `20261202000002_youtube_publish_safety.sql` through
  `20261202000005_publishing_video_thumbnails.sql` are still pending. `supabase
  projects list` confirms the CLI has no access token, and no local project link
  exists. A direct-URL `db push --dry-run` could not reach the Postgres host:
  DNS returns only an IPv6 address for the direct endpoint, which this runtime
  cannot connect to. The project-specific session-pooler URL was not available
  from the dashboard UI during this run. No migration was applied. The earlier
  `supabase db diff` also remains incomplete because its shadow-database step
  requires Docker or Podman, neither of which is installed.
- The public anon-key check returned HTTP 401 / PostgreSQL `42501 permission
  denied` for all 13 sensitive tables. `subscription_plans` returned HTTP 200,
  as intended for the public plan catalog. This verifies anon access is blocked
  by grants for protected relations; authenticated owner-scoped access is not
  covered by this anon-only check.
- Vercel's `contentforge` project is open under the signed-in account. Its
  environment-variable page had older Supabase entries. The old URL and two
  redirect variables were removed. The replacement URL and publishable key are
  now Config variables for all environments. A new `SUPABASE_SERVICE_ROLE_KEY`
  was created in Supabase and saved as a Secret for Production, Preview, and
  Development. Production was redeployed from the existing source with the
  latest project settings and reached Ready; the production domain is assigned
  to that deployment. No user-facing application flows were exercised because
  the owner asked to keep this phase focused on database setup.
- `.env.local` contains the project URL, publishable key, project ref, a
  database-password entry, and a service-role-key entry. The service-role entry
  is still the old key (219 characters), and the password is not confirmed to
  be the current password (96 characters); neither credential was printed.
  The new service-role key and current database password still need to be
  copied from the replacement project before local server flows can be verified.
- A real local Google sign-in was attempted. Google returns `400:
  redirect_uri_mismatch` for the Supabase callback
  `https://ubtosyddseunsqfufzzs.supabase.co/auth/v1/callback`. Google Cloud
  project `contentforge-oauth` denies the signed-in account
  `resourcemanager.projects.get`, so its OAuth client cannot be edited from
  this account. A project owner must add this callback to the existing web
  OAuth client's authorized redirect URIs or grant the account an appropriate
  OAuth client editing role.

## Remaining verification blockers

- No `supabase db diff` output can be produced on this machine until Docker or
  Podman is available; consequently schema drift is not formally ruled out.
- `.env.local` still needs the replacement project's service-role key and the
  confirmed current database password. The values currently present are not
  usable as verified replacement-project credentials.
- The Google callback must be added by someone with access to the OAuth client;
  Google sign-in cannot be considered end-to-end verified yet.
- Application flows have not been tested, per the owner's instruction to keep
  the phase on database setup while the site is still under development.

## Defined and used

### Tables, columns, constraints, and relationships

Types and nullability/defaults below are taken from the SQL migrations. `?`
means nullable; `NOT NULL` is written explicitly. Primary/unique/check
constraints are the SQL-defined ones.

| Table | Columns | Relationships / use |
|---|---|---|
| `profiles` | `id uuid PK NOT NULL`; `full_name text?`; `avatar_url text?`; `preferred_language text NOT NULL DEFAULT 'ar'`; `theme text NOT NULL DEFAULT 'system'`; `created_at timestamptz NOT NULL DEFAULT now()` | `id -> auth.users.id ON DELETE CASCADE`; auth profile, settings, Google metadata |
| `user_providers` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `provider text NOT NULL`; `encrypted_key text NOT NULL`; `key_last4 text NOT NULL DEFAULT ''`; `is_default boolean NOT NULL DEFAULT false`; `default_model text?`; `last_validated_at timestamptz?`; `status text NOT NULL DEFAULT 'unverified'`; `created_at timestamptz NOT NULL DEFAULT now()` | `user_id -> auth.users.id CASCADE`; unique `(user_id, provider)`; BYOK key CRUD, safe view for listing |
| `conversations` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `tool_type text NOT NULL`; `title text?`; `provider_used text?`; `model_used text?`; `output_language text NOT NULL`; `tool_settings jsonb NOT NULL DEFAULT '{}'`; `is_favorite boolean NOT NULL DEFAULT false`; `created_at timestamptz NOT NULL DEFAULT now()`; `updated_at timestamptz NOT NULL DEFAULT now()` | `user_id -> auth.users.id CASCADE`; history and generation |
| `messages` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `conversation_id uuid NOT NULL`; `role text NOT NULL`; `content text NOT NULL`; `tokens_used integer?`; `created_at timestamptz NOT NULL DEFAULT now()` | `conversation_id -> conversations.id CASCADE`; conversation messages |
| `favorites` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `conversation_id uuid NOT NULL`; `created_at timestamptz NOT NULL DEFAULT now()` | user and conversation FKs cascade; unique `(user_id, conversation_id)`; favorites API |
| `subscription_plans` | `id text PK NOT NULL`; `name text NOT NULL`; `monthly_price_cents integer NOT NULL`; `annual_price_cents integer NOT NULL`; `paymob_plan_id_monthly text?`; `paymob_plan_id_annual text?`; `monthly_generation_limit integer?`; `max_saved_providers integer NOT NULL`; `features jsonb NOT NULL DEFAULT '[]'` | Public read plan catalog and billing FKs; seeded `free`, `pro`, `agency` |
| `subscriptions` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `plan_id text NOT NULL`; `billing_interval text NOT NULL`; `paymob_customer_id text?`; `paymob_subscription_id text?`; `paymob_transaction_id text?`; `status text NOT NULL`; `current_period_start timestamptz?`; `current_period_end timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `updated_at timestamptz NOT NULL DEFAULT now()` | user FK cascades; plan FK; unique user; status/billing checks; billing status and webhook |
| `billing_checkout_sessions` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `merchant_order_id text NOT NULL UNIQUE`; `user_id uuid NOT NULL`; `plan_id text NOT NULL`; `billing_interval text NOT NULL`; `amount_cents integer NOT NULL`; `currency text NOT NULL DEFAULT 'EGP'`; `status text NOT NULL DEFAULT 'pending'`; `paymob_order_id text?`; `paymob_transaction_id text?`; `failure_reason text?`; `created_at timestamptz NOT NULL DEFAULT now()`; `updated_at timestamptz NOT NULL DEFAULT now()` | user/plan FKs; checkout and webhook, service-role only |
| `usage_counters` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `period_start date NOT NULL`; `generations_count integer NOT NULL DEFAULT 0`; `title_suggestions_count integer NOT NULL DEFAULT 0` | user FK cascades; unique `(user_id, period_start)`; generation and title usage |
| `platform_connections` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `platform text NOT NULL`; `platform_account_id text NOT NULL`; `platform_account_name text?`; `platform_account_avatar_url text?`; `access_token_encrypted text NOT NULL`; `refresh_token_encrypted text?`; `token_expires_at timestamptz?`; `scopes text[]?`; `status text NOT NULL DEFAULT 'active'`; `last_error text?`; `created_at timestamptz NOT NULL DEFAULT now()`; `updated_at timestamptz NOT NULL DEFAULT now()` | user FK cascades; unique `(user_id, platform, platform_account_id)`; OAuth and posting |
| `publishing_posts` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `media_url text?`; `media_type text?`; `base_caption text?`; `status text NOT NULL DEFAULT 'draft'`; `scheduled_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `updated_at timestamptz NOT NULL DEFAULT now()`; `first_comment_text text?` | user FK cascades; `media_url` accepts the direct HTTPS or public Storage URL consumed by existing publisher; schedule/history |
| `post_platform_targets` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `post_id uuid NOT NULL`; `connection_id uuid NOT NULL`; `platform text NOT NULL`; `custom_caption text?`; `status text NOT NULL DEFAULT 'pending'`; `platform_post_id text?`; `platform_post_url text?`; `error_message text?`; `retry_count integer NOT NULL DEFAULT 0`; `published_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `publish_options jsonb NOT NULL DEFAULT '{}'`; `attempt_id uuid?`; `external_comment_id text?`; `comment_pending boolean NOT NULL DEFAULT false`; `unknown_reason text?`; `thumbnail_status text NOT NULL DEFAULT 'not_requested'`; `thumbnail_error text?` | post FK cascades; connection FK cascades (20261013000000); per-platform posting/status |
| `publishing_jobs` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `post_platform_target_id uuid NOT NULL`; `run_at timestamptz NOT NULL DEFAULT now()`; `attempts integer NOT NULL DEFAULT 0`; `max_attempts integer NOT NULL DEFAULT 3`; `status text NOT NULL DEFAULT 'pending'`; `locked_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `lease_expires_at timestamptz?` | target FK cascades; queue and cron worker |
| `publish_events` | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `target_id uuid NOT NULL`; `step text NOT NULL`; `status text NOT NULL`; `request_summary jsonb NOT NULL DEFAULT '{}'`; `response_summary jsonb NOT NULL DEFAULT '{}'`; `at timestamptz NOT NULL DEFAULT now()` | target FK cascades; per-step publisher audit history |
| `publish_oauth_states` (local migration) | `id uuid PK NOT NULL DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `platform text NOT NULL`; `state_hash text NOT NULL UNIQUE`; `code_verifier_encrypted text NOT NULL`; `expires_at timestamptz NOT NULL`; `consumed_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()` | `user_id -> auth.users.id ON DELETE CASCADE`; server-only OAuth state, single-use and expiring |

The migration-defined policy is owner-scoped for user data (including child
rows through their parent), service-role writes for server-only billing and
  queue operations, and public read-only access to `subscription_plans`. RLS is
  enabled on all 14 tables. `platform_connections_safe` omits encrypted tokens;
`user_providers_safe` omits encrypted API keys.

### Functions, triggers, extensions, storage, and auth

- Application extensions: `pgcrypto`; `pg_cron` and `pg_net` in schema
  `extensions`. The live project also has Supabase-managed/default extensions
  `pg_stat_statements`, `plpgsql`, `supabase_vault`, and `uuid-ossp`.
- RPCs: `increment_usage(uuid,date)`, `increment_title_usage(uuid,date)`,
  `activate_paymob_checkout(uuid,text,timestamptz,timestamptz)`,
  `get_pending_publishing_jobs(integer)`, `lock_publishing_job(uuid)`, and
  `claim_next_publish_job()`. Pending publisher migrations add
  `consume_publish_oauth_state(text,text)`, `claim_publish_job(uuid)`, and
  `transition_publish_target(uuid,text[],text,jsonb,text,text,jsonb,jsonb)`.
- Trigger functions: `set_updated_at()` on conversations, subscriptions,
  checkout sessions, platform connections, and publishing posts;
  `handle_new_user()` creates/updates a profile on `auth.users` insert.
- Storage: public bucket `publishing-media`, limited to 1 GiB per object and
  `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`,
  `video/quicktime`, `video/webm`, and `video/x-matroska`; upload path is
  `{auth.uid()}/{filename}`; browser uploads with the signed-in user's session;
  authenticated reads/writes are owner-folder scoped and public reads support
  platform delivery.
- Auth code uses email/password signup and login, Google OAuth (`openid email
  profile`), email confirmation fallback messaging, callback code exchange,
  password reset/update, session lookup, and sign-out. Signup expects email
  confirmation when Supabase returns no session. Live Supabase settings confirm
  email and Google are enabled, email confirmation is on, the site URL is
  `https://contentforge-weld.vercel.app`, and redirect URLs include production
  and `http://localhost:3000/auth/callback`. Supabase starts the Google OAuth
  flow, but the real local test fails at Google with `redirect_uri_mismatch`;
  the required callback is `https://ubtosyddseunsqfufzzs.supabase.co/auth/v1/callback`.
  The signed-in Google account lacks access to project `contentforge-oauth`, so
  its OAuth client cannot be edited from this account. `types/database.ts`
  contains the inspected base schema plus types for pending additive
  migrations; it typechecks. There are no
  `supabase/functions` edge functions.
- The cron migration schedules the database `pg_cron` job every minute to call
  `/api/publishing/process-jobs` using Vault secrets named
  `contentforge_app_url` and `contentforge_cron_secret`.

### Code references

Database calls were inventoried across `app/`, `lib/`, `services/`, and
`scripts/`. They touch the 14 live base tables plus the local
`publish_oauth_states` table, the two safe views, and the live and pending RPCs
above. Important call sites include `services/generate.ts`,
`services/publishing.ts`, `lib/auth/profile.ts`, `lib/billing/status.ts`,
`app/api/providers/*`, `app/api/history/*`, `app/api/favorites/route.ts`,
`app/api/billing/*`, and `app/api/publishing/*`.

## Used but NOT defined (gaps found and filled)

1. **Storage limits and accepted MIME types:** the composer accepts
   `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`,
   `video/quicktime`, `video/webm`, and `video/x-matroska` (the drop handler
   accepts Matroska even though the HTML picker omits it); it rejects videos over 1 GiB in its
   general file-selection path (`app/(dashboard)/dashboard/publishing/composer/page.tsx`).
   Filled by `20261202000000_explicit_app_grants_and_storage_limits.sql`: the
   live bucket has the 1 GiB cap and accepted MIME list above. This is the
   narrowest cap that matches the existing general upload flow; per-platform
   UI limits remain stricter where applicable.
2. **Explicit grants for the app roles:** `supabase/GRANTS_FIX.sql` records
   table/view privileges required by actual PostgREST calls. Filled by
   `20261202000000_explicit_app_grants_and_storage_limits.sql`, which makes
   grants part of the clean bootstrap instead of relying on dashboard defaults.
   Public table grants are constrained by RLS, with `subscription_plans`
   intentionally public-read. Anonymous requests to protected tables are
   denied (`401`, PostgreSQL `42501 permission denied`); signed-in user access
   still needs a user session to verify.
3. **Publisher reliability schema:** the requested idempotent publisher needs
   step history, claim attempt identity, comment tracking, and explicit
   `claimed`, `uploading`, `commenting`, `done`, `unknown`, and `needs_reauth`
   target states. Existing `platform_post_id`, `platform_post_url`,
   `media_url`, `run_at`, and `locked_at` are reused. A separate publishing
   migration `20261202000001_publishing_reliability.sql` adds `publish_events`
   and only the missing target/post/job fields and status constraint values,
   with no existing column rename or drop.

## Defined but unused

- `supabase/APPLY_NOW.sql` is a non-migration manual bootstrap duplicate of the
  core schema, privileges, and profile backfill; do not execute it. The
  numbered migration history is the sole provisioning source.
- `20261012000001_lock_down_internal_rpc.sql` used to revoke a nonexistent
  `public.rls_auto_enable()` function. No migration or app code defines it;
  its stale revoke was removed so the clean bootstrap can proceed.
- `billing_checkout_sessions` and `activate_paymob_checkout` are used only by
  server-side Paymob checkout/webhook code; they intentionally have no
  authenticated client policy. Their service-role path is active, so they are
  not unused schema.
- No other table, view, RPC, trigger, extension, or bucket in the migration
  history was found without an application or scheduled-worker use.
