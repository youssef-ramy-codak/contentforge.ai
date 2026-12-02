import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { createPaymobCheckout, isPaymobConfigured } from "@/lib/billing/paymob";
import { PLAN_PRICES_EGP, type BillingInterval, type PlanId } from "@/lib/plans";
import { jsonError, jsonOk } from "@/lib/api/response";

const VALID_PLANS = new Set<PlanId>(["pro", "agency"]);
const VALID_INTERVALS = new Set<BillingInterval>(["monthly", "annual"]);

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);
  if (!isPaymobConfigured()) return jsonError("Paymob checkout is not configured on the server.", 503);

  let input: { planId?: unknown; billingInterval?: unknown };
  try { input = await req.json(); } catch { return jsonError("Invalid request body.", 400); }
  if (typeof input.planId !== "string" || !VALID_PLANS.has(input.planId as PlanId)) return jsonError("Invalid plan.", 400);
  if (typeof input.billingInterval !== "string" || !VALID_INTERVALS.has(input.billingInterval as BillingInterval)) return jsonError("Invalid billing interval.", 400);

  const planId = input.planId as Exclude<PlanId, "free">;
  const billingInterval = input.billingInterval as BillingInterval;
  const amountCents = PLAN_PRICES_EGP[planId][billingInterval] * 100;
  const currency = process.env.PAYMOB_CURRENCY?.trim().toUpperCase() || "EGP";
  const merchantOrderId = randomUUID();
  const admin = createServiceClient();
  const { error } = await admin.from("billing_checkout_sessions").insert({
    merchant_order_id: merchantOrderId, user_id: user.id, plan_id: planId,
    billing_interval: billingInterval, amount_cents: amountCents, currency, status: "pending",
  });
  if (error) {
    console.error("Failed to create Paymob checkout session", error);
    return jsonError("Could not start checkout.", 500);
  }

  try {
    const nameParts = String(user.user_metadata?.full_name || user.user_metadata?.name || "ContentForge Customer").trim().split(/\s+/);
    const checkout = await createPaymobCheckout({
      amountCents, currency, orderId: merchantOrderId, email: user.email || "customer@example.com",
      firstName: nameParts[0] || "Customer", lastName: nameParts.slice(1).join(" ") || "Customer",
      phoneNumber: user.phone || "+201000000000",
    });
    const { error: updateError } = await admin.from("billing_checkout_sessions")
      .update({ paymob_order_id: checkout.orderId }).eq("merchant_order_id", merchantOrderId);
    if (updateError) throw new Error("Could not save Paymob order.");
    return jsonOk({ iframeUrl: checkout.iframeUrl });
  } catch (error) {
    await admin.from("billing_checkout_sessions").update({ status: "failed", failure_reason: "checkout_initialization_failed" }).eq("merchant_order_id", merchantOrderId);
    console.error("Paymob checkout initialization failed", error);
    return jsonError("Could not start Paymob checkout. Please try again.", 502);
  }
}
