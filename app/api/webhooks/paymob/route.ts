import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { verifyPaymobHmac } from "@/lib/billing/paymob";

type PaymobCallback = { type?: string; obj?: Record<string, unknown>; hmac?: string };

export async function GET(req: Request) {
  const merchantOrderId = new URL(req.url).searchParams.get("merchant_order_id");
  if (!merchantOrderId) return NextResponse.json({ error: "Missing checkout reference." }, { status: 400 });
  const admin = createServiceClient();
  const { data } = await admin.from("billing_checkout_sessions").select("status")
    .eq("merchant_order_id", merchantOrderId).maybeSingle();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const destination = new URL("/dashboard/billing", appUrl);
  destination.searchParams.set("payment", data?.status === "paid" ? "success" : "pending");
  return NextResponse.redirect(destination);
}

export async function POST(req: Request) {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!secret) return NextResponse.json({ error: "Paymob webhook is not configured." }, { status: 503 });
  let payload: PaymobCallback;
  try { payload = await req.json() as PaymobCallback; }
  catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  const url = new URL(req.url);
  const signature = url.searchParams.get("hmac") || payload.hmac;
  if (!signature || !verifyPaymobHmac(payload as Record<string, unknown>, signature, secret)) {
    return NextResponse.json({ error: "Invalid Paymob signature." }, { status: 401 });
  }
  const transaction = payload.obj;
  if (!transaction) return NextResponse.json({ error: "Missing transaction." }, { status: 400 });
  if (payload.type && payload.type !== "TRANSACTION") return NextResponse.json({ received: true, status: "ignored_event" });
  if (transaction.success !== true || transaction.pending === true || transaction.error_occured === true) {
    return NextResponse.json({ received: true, status: "unpaid" });
  }
  const paymobOrder = transaction.order as Record<string, unknown> | undefined;
  const merchantOrderId = paymobOrder?.merchant_order_id;
  const orderId = paymobOrder?.id;
  const transactionId = transaction.id;
  if (!merchantOrderId || !orderId || !transactionId) return NextResponse.json({ error: "Missing transaction references." }, { status: 400 });

  const admin = createServiceClient();
  const { data: session, error } = await admin.from("billing_checkout_sessions").select("*")
    .eq("merchant_order_id", String(merchantOrderId)).maybeSingle();
  if (error) {
    console.error("Paymob session lookup failed", error);
    return NextResponse.json({ error: "Could not load checkout." }, { status: 500 });
  }
  if (!session) return NextResponse.json({ error: "Checkout not found." }, { status: 404 });
  if (session.status === "paid") return NextResponse.json({ received: true, status: "already_processed" });
  if (String(orderId) !== String(session.paymob_order_id) || Number(transaction.amount_cents) !== session.amount_cents || String(transaction.currency).toUpperCase() !== String(session.currency).toUpperCase()) {
    console.error("Paymob transaction did not match checkout", { sessionId: session.id, orderId });
    return NextResponse.json({ error: "Transaction does not match checkout." }, { status: 400 });
  }

  const now = new Date();
  const periodEnd = new Date(now);
  if (session.billing_interval === "annual") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  else periodEnd.setMonth(periodEnd.getMonth() + 1);
  const { data: activated, error: activationError } = await admin.rpc("activate_paymob_checkout", {
    p_checkout_session_id: session.id, p_paymob_transaction_id: String(transactionId),
    p_period_start: now.toISOString(), p_period_end: periodEnd.toISOString(),
  });
  if (activationError) {
    console.error("Paymob subscription activation failed", activationError);
    return NextResponse.json({ error: "Could not activate subscription." }, { status: 500 });
  }
  if (activated !== true) return NextResponse.json({ error: "Checkout was already processed." }, { status: 409 });
  return NextResponse.json({ received: true, status: "success" });
}
