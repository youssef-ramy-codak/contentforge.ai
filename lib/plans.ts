export type PlanId = "free" | "pro" | "agency";
export type BillingInterval = "monthly" | "annual";

/**
 * Display prices in EGP (not piastres).
 * IMPORTANT: These MUST stay in sync with the `subscription_plans` table in Supabase.
 * The `subscription_plans` table is the single source of truth for pricing.
 * If you update prices here, you must also update the corresponding migration
 * to keep the database values aligned.
 */
export const PLAN_PRICES_EGP = {
  free: { monthly: 0, annual: 0 },
  pro: { monthly: 299, annual: 2990 },
  agency: { monthly: 799, annual: 7990 },
} as const satisfies Record<PlanId, { monthly: number; annual: number }>;

/** Soft platform generation caps per calendar month (BYOK tokens are separate). */
export const PLAN_GENERATION_LIMITS: Record<PlanId, number> = {
  free: 5,
  pro: 2000,
  agency: 10000,
};

export const PLAN_ORDER: PlanId[] = ["free", "pro", "agency"];

export function displayMonthlyPrice(
  planId: PlanId,
  interval: BillingInterval,
): number {
  const prices = PLAN_PRICES_EGP[planId];
  if (interval === "annual") return Math.round(prices.annual / 12);
  return prices.monthly;
}

export function annualSavingsPercent(planId: Exclude<PlanId, "free">): number {
  const { monthly, annual } = PLAN_PRICES_EGP[planId];
  if (monthly <= 0) return 0;
  return Math.round((1 - annual / (monthly * 12)) * 100);
}

export function usageRatio(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(1, used / limit);
}

/** Show topbar warning when at least 80% of the monthly cap is used. */
export const USAGE_WARNING_RATIO = 0.8;
