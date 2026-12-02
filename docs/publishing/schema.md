# Publishing schema

Inspected: 2026-12-02. Source: the replacement project's live catalog and
`supabase/migrations/20260730_publishing.sql`,
`20260922000000_publishing_reliability.sql`,
`20261013000000_connection_delete_cascade.sql`,
`20261013000001_recover_stale_publishing_jobs.sql`,
`20261202000000_explicit_app_grants_and_storage_limits.sql`, and
`20261202000001_publishing_reliability.sql`.

All existing publishing-table columns are preserved. New work is additive.

## Tables

| Table | Columns and definitions | Relations |
|---|---|---|
| `publishing_posts` | `id uuid PK DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `media_url text?`; `media_type text?`; `base_caption text?`; `status text NOT NULL DEFAULT 'draft'`; `scheduled_at timestamptz?`; `created_at`, `updated_at timestamptz NOT NULL DEFAULT now()`; `first_comment_text text?` | `user_id -> auth.users.id ON DELETE CASCADE` |
| `platform_connections` | `id uuid PK DEFAULT gen_random_uuid()`; `user_id uuid NOT NULL`; `platform text NOT NULL`; `platform_account_id text NOT NULL`; `platform_account_name`, `platform_account_avatar_url text?`; `access_token_encrypted text NOT NULL`; `refresh_token_encrypted text?`; `token_expires_at timestamptz?`; `scopes text[]?`; `status text NOT NULL DEFAULT 'active'`; `last_error text?`; `created_at`, `updated_at timestamptz NOT NULL DEFAULT now()` | `user_id -> auth.users.id ON DELETE CASCADE`; unique `(user_id, platform, platform_account_id)` |
| `post_platform_targets` | `id uuid PK DEFAULT gen_random_uuid()`; `post_id uuid NOT NULL`; `connection_id uuid NOT NULL`; `platform text NOT NULL`; `custom_caption text?`; `status text NOT NULL DEFAULT 'pending'`; `platform_post_id`, `platform_post_url`, `error_message text?`; `retry_count integer NOT NULL DEFAULT 0`; `published_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `publish_options jsonb NOT NULL DEFAULT '{}'`; `attempt_id uuid?`; `external_comment_id text?`; `comment_pending boolean NOT NULL DEFAULT false`; `unknown_reason text?` | `post_id -> publishing_posts.id ON DELETE CASCADE`; `connection_id -> platform_connections.id ON DELETE CASCADE` |
| `publishing_jobs` | `id uuid PK DEFAULT gen_random_uuid()`; `post_platform_target_id uuid NOT NULL`; `run_at timestamptz NOT NULL DEFAULT now()`; `attempts integer NOT NULL DEFAULT 0`; `max_attempts integer NOT NULL DEFAULT 3`; `status text NOT NULL DEFAULT 'pending'`; `locked_at timestamptz?`; `created_at timestamptz NOT NULL DEFAULT now()`; `lease_expires_at timestamptz?` | `post_platform_target_id -> post_platform_targets.id ON DELETE CASCADE` |
| `publish_events` | `id uuid PK DEFAULT gen_random_uuid()`; `target_id uuid NOT NULL`; `step`, `status text NOT NULL`; `request_summary`, `response_summary jsonb NOT NULL DEFAULT '{}'`; `at timestamptz NOT NULL DEFAULT now()` | `target_id -> post_platform_targets.id ON DELETE CASCADE` |

The generated type file is `types/database.ts`. Live inspection confirmed these
tables, RLS on every table, and owner policies that follow target/event rows
through their parent post. Only `publish_events` is client-readable; writes and
all publishing jobs are service-role-only.

The current local migration also adds `upload_session_encrypted text?`,
`upload_offset bigint NOT NULL DEFAULT 0`, `upload_total_bytes bigint?`, and
`upload_mime_type text?` to `post_platform_targets`, plus the
`publish_oauth_states` table. OAuth states are hashed, single-use, expire, and
store an encrypted PKCE verifier. These additions are local code until the new
migration is pushed; they are not part of the previously inspected live schema.

## Queue and event flow

- One job is claimed by `claim_next_publish_job()` or the user-scoped overload
  `claim_publish_job(uuid)`. The claim has a 5-minute lease.
- `publish_events` records each request and response step. The new transition
  RPC updates the target with compare-and-set semantics and appends its event in
  the same database transaction.
- Existing `platform_post_id` stores YouTube's external video ID. It is checked
  before any upload is attempted. `unknown` is terminal until an owner resolves
  it; the worker never blind-retries an uncertain video creation.
- YouTube resumable session URLs are encrypted before storage. The added offset,
  size, and MIME columns let each HTTP invocation transfer one resumable chunk.
- The existing Supabase `pg_cron` trigger runs every minute and calls the
  authenticated HTTP route. The Vercel Hobby cron is not precise enough for the
  requested daily 21:00 Cairo schedule (it has hourly precision); avoid relying
  on it for that schedule.

## New additive migration

`20261203000000_youtube_publish_safety.sql` adds only the resumable upload
metadata, single-use PKCE OAuth states, and transaction-safe target
transition/claim functions. It does not rename or drop columns from any
existing publishing table. The new worker enables YouTube only; other
connectors remain unavailable in the safe worker until their platform flows are
implemented and verified end to end.
