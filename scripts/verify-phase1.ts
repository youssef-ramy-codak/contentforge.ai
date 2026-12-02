import { createClient } from "@supabase/supabase-js";
import { decryptSecret, encryptSecret, last4 } from "../lib/security/encryption";

/**
 * Phase 1 verification helpers — run with:
 *   npx tsx scripts/verify-phase1.ts
 *
 * Requires migration applied + ENCRYPTION_KEY set.
 */

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

async function main() {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anon = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  // --- Encryption round-trip ---
  process.env.ENCRYPTION_KEY ??= requireEnv("ENCRYPTION_KEY");
  const sample = "sk-test-contentforge-phase1-key";
  const enc = encryptSecret(sample);
  const dec = decryptSecret(enc);
  if (dec !== sample) throw new Error("Encryption round-trip FAILED");
  console.log("[ok] encryption round-trip");
  console.log("[ok] mask last4 =", last4(sample));

  // --- Anon client must not read other users' private rows ---
  const anonClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const tables = [
    "profiles",
    "user_providers",
    "conversations",
    "messages",
    "favorites",
    "subscriptions",
    "usage_counters",
  ] as const;

  for (const table of tables) {
    const { data, error } = await anonClient.from(table).select("*").limit(10);
    const rows = data?.length ?? 0;
    // Unauthenticated anon should get 0 rows (RLS) — or an auth error.
    if (rows > 0) {
      throw new Error(
        `RLS FAIL: anon read ${rows} row(s) from ${table}. error=${error?.message ?? "none"}`,
      );
    }
    console.log(
      `[ok] RLS anon read ${table}: 0 rows (error=${error?.message ?? "none"})`,
    );
  }

  // Plans are public-read
  const { data: plans, error: plansError } = await anonClient
    .from("subscription_plans")
    .select("id,name,monthly_price_cents");
  if (plansError) throw new Error(`subscription_plans read failed: ${plansError.message}`);
  console.log("[ok] subscription_plans public seed:", plans);

  console.log("\nPhase 1 verification PASSED");
}

main().catch((err) => {
  console.error("\nPhase 1 verification FAILED:", err);
  process.exit(1);
});
