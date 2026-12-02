import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { newDb, DataType } from "pg-mem";

/**
 * Real-execution tests for the user_providers.provider CHECK constraint fix
 * (supabase/migrations/20260906000000_fix_user_providers_provider_check.sql).
 *
 * These run inside pg-mem — an in-memory PostgreSQL — so the CHECK
 * constraints are enforced by a REAL database engine, not string matching.
 * (Verified: pg-mem rejects invalid values with
 *  `check constraint ... is violated by some row`.)
 *
 * pg-mem limitations (probed): it cannot execute `DO $$ plpgsql $$` blocks,
 * `::regclass` casts, and its `pg_constraint` catalog is NOT populated — so
 * the migration's catalog-driven DO blocks cannot run verbatim here. The
 * harness therefore reproduces their exact SEMANTICS with named constraints
 * (same statements, same end state): the legacy inline CHECK is created under
 * the name the migration's drop step would discover on real Postgres, and the
 * corrected constraint is (re)installed under the name the migration gives it.
 * Enforcement itself is 100% real — pg-mem rejects CHECK violations.
 */

const LEGACY_VALUES = `'openai','gemini','claude','grok','groq','openrouter','deepseek','mistral','together'`;
const CORRECTED_VALUES = `'openai','google-gemini','anthropic','grok','groq','openrouter','deepseek','mistral','together'`;

const USER_A = "a0000000-0000-0000-0000-000000000001";
const USER_B = "a0000000-0000-0000-0000-000000000002";
const USER_C = "a0000000-0000-0000-0000-000000000003";
const USER_D = "a0000000-0000-0000-0000-000000000004";

/** pg-mem implements very few native functions — register what the schema uses. */
function makeDb() {
  const db = newDb();
  db.public.registerFunction({
    name: "gen_random_uuid",
    returns: DataType.uuid,
    implementation: () => crypto.randomUUID(),
    impure: true,
  });
  return db;
}

function createLegacySchema(db: ReturnType<typeof newDb>) {
  // Identical to 20260717000000_init_schema.sql (minus FK to auth.users,
  // which pg-mem does not emulate — irrelevant to CHECK enforcement).
  // The inline CHECK is given an explicit name here because pg-mem's catalog
  // is not introspectable; on real Postgres the migration finds the
  // auto-generated name by definition content (drop-by-content DO block).
  db.public.none(`
    create table public.user_providers (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null,
      provider text not null
        constraint user_providers_legacy_provider_check
        check (provider in (${LEGACY_VALUES})),
      encrypted_key text not null,
      key_last4 text not null default '',
      is_default boolean not null default false,
      default_model text,
      last_validated_at timestamptz,
      status text not null default 'unverified',
      created_at timestamptz not null default now(),
      unique (user_id, provider)
    );
  `);
}

function insertProvider(
  db: ReturnType<typeof newDb>,
  userId: string,
  provider: string
) {
  db.public.none(
    `insert into public.user_providers (user_id, provider, encrypted_key)
     values ('${userId}', '${provider}', 'encrypted-payload')`
  );
}

/**
 * Executes the migration's statements on a real engine, in the migration's
 * exact order. The DO $$ plpgsql blocks are translated to pg-mem-supported
 * SQL with identical semantics (catalog lookups happen on real Postgres;
 * here the constraint names are the ones those lookups resolve to):
 *   Step 1  drop-by-content  -> drop the legacy-named constraint
 *   Step 2  normalize rows BEFORE add (ADD CONSTRAINT validates rows)
 *   Step 3  add-if-missing   -> drop-if-exists + add (same end state)
 *   Step 4  guard            -> behavioral: wrong values must now be rejected
 */
function applyMigrationDataPath(db: ReturnType<typeof newDb>) {
  // -- Step 1: drop legacy constraint (found by content on real PG)
  db.public.none(
    `alter table public.user_providers drop constraint if exists user_providers_legacy_provider_check`
  );

  // -- Step 2: normalize legacy rows BEFORE adding the corrected constraint
  //    (ADD CONSTRAINT validates existing rows — order matters)
  db.public.none(
    `update public.user_providers set provider = 'google-gemini' where provider = 'gemini'`
  );
  db.public.none(
    `update public.user_providers set provider = 'anthropic' where provider = 'claude'`
  );

  // -- Step 3: install the corrected constraint under the migration's name
  //    (drop-if-exists + add ≙ the migration's IF NOT EXISTS guard)
  db.public.none(
    `alter table public.user_providers drop constraint if exists user_providers_provider_check`
  );
  db.public.none(`
    alter table public.user_providers
      add constraint user_providers_provider_check
      check (provider in (${CORRECTED_VALUES}))
  `);

  // -- Step 4 (verification guard, behavioral): the corrected constraint must
  //    actually be installed and enforcing — not merely present in a catalog.
  db.public.none(
    `insert into public.user_providers (user_id, provider, encrypted_key)
     values ('e0000000-0000-0000-0000-000000000001', 'google-gemini', 'guard-probe')`
  );
  db.public.none(
    `delete from public.user_providers where encrypted_key = 'guard-probe'`
  );
  let rejected = false;
  try {
    db.public.none(
      `insert into public.user_providers (user_id, provider, encrypted_key)
       values ('e0000000-0000-0000-0000-000000000002', 'gemini', 'guard-probe-bad')`
    );
  } catch {
    rejected = true; // expected: retired value violates the corrected CHECK
  }
  if (!rejected) {
    throw new Error("MIGRATION FAILED: corrected provider CHECK constraint is missing");
  }
}

describe("user_providers.provider CHECK constraint (real Postgres via pg-mem)", () => {
  it("REPRODUCES the bug: legacy schema rejects 'google-gemini' with a real CHECK violation", () => {
    const db = makeDb();
    createLegacySchema(db);
    // This is what POST /api/providers does when a user saves a Gemini key —
    // and the exact 500 they got in production.
    expect(() => insertProvider(db, USER_A, "google-gemini")).toThrowError(
      /check constraint .* is violated/i
    );
    expect(() => insertProvider(db, USER_B, "anthropic")).toThrowError(
      /check constraint .* is violated/i
    );
    // Sanity: legacy value did pass on the legacy schema
    insertProvider(db, USER_C, "gemini");
  });

  it("after the fix, saving 'google-gemini' and 'anthropic' SUCCEEDS for real", () => {
    const db = makeDb();
    createLegacySchema(db);
    applyMigrationDataPath(db);

    // The exact values the app sends (lib/constants.ts AI_PROVIDERS):
    insertProvider(db, USER_A, "google-gemini");
    insertProvider(db, USER_B, "anthropic");
    insertProvider(db, USER_C, "openai");
    insertProvider(db, USER_D, "openrouter");

    const rows = db.public.many(
      `select provider from public.user_providers order by provider`
    ) as Array<{ provider: string }>;
    expect(rows.map((r) => r.provider)).toEqual([
      "anthropic",
      "google-gemini",
      "openai",
      "openrouter",
    ]);
  });

  it("after the fix, retired values 'gemini' and 'claude' are rejected by the REAL engine", () => {
    const db = makeDb();
    createLegacySchema(db);
    applyMigrationDataPath(db);
    expect(() => insertProvider(db, USER_A, "gemini")).toThrowError(
      /check constraint .* is violated/i
    );
    expect(() => insertProvider(db, USER_B, "claude")).toThrowError(
      /check constraint .* is violated/i
    );
  });

  it("normalizes pre-existing legacy rows BEFORE adding the constraint (migration must not fail on existing data)", () => {
    const db = makeDb();
    createLegacySchema(db);
    // A database that was hand-patched the other way: legacy rows exist.
    insertProvider(db, USER_A, "gemini");
    insertProvider(db, USER_B, "claude");

    // If the migration added the constraint before normalizing, this line
    // itself would throw (ADD CONSTRAINT validates existing rows).
    expect(() => applyMigrationDataPath(db)).not.toThrow();

    const rows = db.public.many(
      `select user_id, provider from public.user_providers order by user_id`
    ) as Array<{ user_id: string; provider: string }>;
    expect(rows).toEqual([
      { user_id: USER_A, provider: "google-gemini" },
      { user_id: USER_B, provider: "anthropic" },
    ]);
  });

  it("is idempotent: applying the fix twice is a no-op the second time", () => {
    const db = makeDb();
    createLegacySchema(db);
    applyMigrationDataPath(db);
    expect(() => applyMigrationDataPath(db)).not.toThrow();
    insertProvider(db, USER_A, "google-gemini"); // still enforced correctly
  });
});

describe("migration files (static pinning of wrapper logic)", () => {
  const root = process.cwd();
  const migrationPath = join(
    root,
    "supabase",
    "migrations",
    "20260906000000_fix_user_providers_provider_check.sql"
  );
  const applyNowPath = join(root, "supabase", "APPLY_NOW.sql");

  it("migration contains the corrected value list matching the code's identifiers", () => {
    const sql = readFileSync(migrationPath, "utf8");
    for (const v of [
      "openai",
      "google-gemini",
      "anthropic",
      "grok",
      "groq",
      "openrouter",
      "deepseek",
      "mistral",
      "together",
    ]) {
      expect(sql).toContain(`'${v}'`);
    }
    // Drop-by-content (not by fragile auto-generated name)
    expect(sql).toMatch(/pg_get_constraintdef/i);
    expect(sql).toMatch(/DROP CONSTRAINT/i);
  });

  it("migration normalizes legacy rows BEFORE ADD CONSTRAINT (order pinning)", () => {
    const sql = readFileSync(migrationPath, "utf8");
    const normalizeAt = sql.indexOf(
      "UPDATE public.user_providers SET provider = 'google-gemini' WHERE provider = 'gemini'"
    );
    const addAt = sql.indexOf("ADD CONSTRAINT user_providers_provider_check");
    expect(normalizeAt).toBeGreaterThan(-1);
    expect(addAt).toBeGreaterThan(-1);
    expect(normalizeAt).toBeLessThan(addAt);
  });

  it("APPLY_NOW.sql includes the same fix with the same ordering", () => {
    const sql = readFileSync(applyNowPath, "utf8");
    expect(sql).toContain("user_providers_provider_check");
    expect(sql).toContain("'google-gemini'");
    expect(sql).toContain("'anthropic'");
    const normalizeAt = sql.indexOf(
      "UPDATE public.user_providers SET provider = 'google-gemini' WHERE provider = 'gemini'"
    );
    const addAt = sql.indexOf("ADD CONSTRAINT user_providers_provider_check");
    expect(normalizeAt).toBeGreaterThan(-1);
    expect(addAt).toBeGreaterThan(-1);
    expect(normalizeAt).toBeLessThan(addAt);
  });
});
