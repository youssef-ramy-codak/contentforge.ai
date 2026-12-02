import type { PlanId } from "@/lib/plans";

/**
 * Free-access period switch (single source of truth for "everything is free").
 *
 * How it works:
 *  - Set FREE_ACCESS_UNTIL (ISO date, e.g. 2026-12-31T23:59:59Z) to enable
 *    the free period. While `now < FREE_ACCESS_UNTIL`, every user is treated
 *    as the highest plan (Agency) purely in code.
 *  - Leave FREE_ACCESS_UNTIL unset (or empty/garbage) to run in normal paid
 *    mode. Unset is the SAFE fallback: the site never accidentally goes free.
 *
 * Guarantees:
 *  - ZERO database writes: `subscriptions` rows are never touched, so when
 *    the period ends every user instantly falls back to their real recorded
 *    plan. Reversible by deleting/changing one env var.
 *  - Payment-gateway code (Paymob checkout) is left intact but unreachable
 *    from the UI while the free period is active.
 *  - The env var is parsed on every call (no caching) so changing it takes
 *    effect immediately, even across tests and long-lived server processes.
 */

/** The single highest plan, granted to everyone during the free period. */
export const FREE_ACCESS_PLAN: PlanId = "agency";

function parseDeadline(): Date | null {
  const raw = process.env.FREE_ACCESS_UNTIL?.trim();
  if (!raw) return null; // not configured -> normal paid mode (safe fallback)
  const d = new Date(raw);
  // Garbage value is treated as "not configured" rather than crashing.
  return Number.isNaN(d.getTime()) ? null : d;
}

/** True while the configured free-access window is active. */
export function isFreeAccessActive(now: Date = new Date()): boolean {
  const deadline = parseDeadline();
  if (!deadline) return false;
  return now.getTime() < deadline.getTime();
}

/** The deadline as an ISO string, or null when the free period is off. */
export function freeAccessUntilIso(): string | null {
  return parseDeadline()?.toISOString() ?? null;
}

/**
 * Effective plan for a user: Agency during the free period, otherwise their
 * real recorded plan. This is presentation/limit logic only — callers must
 * never persist the result.
 */
export function effectivePlanId(recordedPlanId: PlanId): PlanId {
  return isFreeAccessActive() ? FREE_ACCESS_PLAN : recordedPlanId;
}
