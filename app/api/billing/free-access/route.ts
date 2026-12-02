import { freeAccessUntilIso } from "@/lib/billing/free-access";
import { jsonOk } from "@/lib/api/response";

/**
 * Public, unauthenticated: the marketing pricing page needs to know whether
 * the free-access promo is active before a visitor signs up. Exposes only
 * the deadline (or null) — no user or billing data.
 */
export async function GET() {
  return jsonOk({ freeAccessUntil: freeAccessUntilIso() });
}
