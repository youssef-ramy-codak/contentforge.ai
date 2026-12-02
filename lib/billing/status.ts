import { createClient } from "@/lib/supabase/server";
import {
  PLAN_GENERATION_LIMITS,
  type BillingInterval,
  type PlanId,
} from "@/lib/plans";
import {
  effectivePlanId,
  freeAccessUntilIso,
  FREE_ACCESS_PLAN,
  isFreeAccessActive,
} from "@/lib/billing/free-access";

export type BillingStatus = {
  planId: PlanId;
  billingInterval: BillingInterval | null;
  status: "active" | "trialing" | "past_due" | "canceled" | "none";
  currentPeriodEnd: string | null;
  generationsUsed: number;
  generationsLimit: number;
  periodStart: string;
  /** Set while the limited-time free-access period is active (ISO date). */
  freeAccessUntil: string | null;
};

/**
 * Free plan: 48-hour rolling bucket (5 generations per window).
 * Pro/Agency: calendar-month bucket (resets on the 1st of each month).
 */
function periodStartForPlan(planId: PlanId): string {
  if (planId === "free") {
    // 48-hour bucket
    const bucketSizeMs = 48 * 60 * 60 * 1000;
    const bucketEpoch = Math.floor(Date.now() / bucketSizeMs) * bucketSizeMs;
    return new Date(bucketEpoch).toISOString().slice(0, 10);
  }
  // Monthly: 1st of the current UTC month
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

export async function getBillingStatus(
  userId: string,
): Promise<BillingStatus> {
  const supabase = await createClient();

  // 1. Resolve plan first (subscription check)
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan_id, billing_interval, status, current_period_end")
    .eq("user_id", userId)
    .in("status", ["active", "trialing"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // 1a. Free-access period (in-memory only): during the window every user is
  // treated as the highest plan. The subscriptions row is never read/written
  // differently, so when the window ends users instantly fall back to their
  // real recorded plan. Delete FREE_ACCESS_UNTIL to disable.
  const planId: PlanId = effectivePlanId(
    sub?.plan_id === "pro" || sub?.plan_id === "agency" ? sub.plan_id : "free",
  );

  // 2. Now pick the correct period window for this plan
  const periodStart = periodStartForPlan(planId);

  // 3. Fetch usage for this plan's window
  const { data: usage } = await supabase
    .from("usage_counters")
    .select("generations_count")
    .eq("user_id", userId)
    .eq("period_start", periodStart)
    .maybeSingle();

  const billingInterval: BillingInterval | null =
    sub?.billing_interval === "monthly" || sub?.billing_interval === "annual"
      ? sub.billing_interval
      : null;

  return {
    planId,
    billingInterval,
    status: (sub?.status as BillingStatus["status"]) ?? "none",
    currentPeriodEnd: sub?.current_period_end ?? null,
    generationsUsed: usage?.generations_count ?? 0,
    generationsLimit: PLAN_GENERATION_LIMITS[planId],
    periodStart,
    freeAccessUntil: freeAccessUntilIso(),
  };
}

/** Exposed for UI to know whether checkout is disabled by the promo period. */
export { FREE_ACCESS_PLAN, isFreeAccessActive };
