import { createHmac, timingSafeEqual } from "crypto";

const PAYMOB_API_BASE = "https://accept.paymob.com/api";

type PaymobAuthResponse = { token?: string };
type PaymobOrderResponse = { id?: number };
type PaymobPaymentKeyResponse = { token?: string };

export function isPaymobConfigured() {
  return Boolean(process.env.PAYMOB_API_KEY && process.env.PAYMOB_INTEGRATION_ID && process.env.PAYMOB_IFRAME_ID && process.env.PAYMOB_HMAC_SECRET);
}

export function verifyPaymobHmac(payload: Record<string, unknown>, receivedHmac: string, secret: string) {
  const obj = payload.obj as Record<string, unknown> | undefined;
  if (!obj || typeof obj !== "object") return false;
  const source = obj.source_data as Record<string, unknown> | undefined;
  const orderedFields = [
    obj.amount_cents, obj.created_at, obj.currency, obj.error_occured,
    obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure,
    obj.is_auth, obj.is_capture, obj.is_refunded, obj.is_standalone_payment,
    obj.is_voided, obj.order, obj.owner, obj.pending,
    obj.source_data_pan ?? source?.pan,
    obj.source_data_sub_type ?? source?.sub_type,
    obj.source_data_type ?? source?.type, obj.success,
  ];
  const message = orderedFields.map((value) => String(value ?? "")).join("");
  const expected = createHmac("sha512", secret).update(message).digest();
  if (!/^[a-f\d]{128}$/i.test(receivedHmac)) return false;
  const actual = Buffer.from(receivedHmac, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function paymobPost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${PAYMOB_API_BASE}/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store",
  });
  if (!response.ok) {
    console.error("Paymob API error", path, response.status, await response.text());
    throw new Error("Paymob could not start checkout.");
  }
  return await response.json() as T;
}

export async function createPaymobCheckout(input: {
  amountCents: number; currency: string; orderId: string; email: string;
  firstName: string; lastName: string; phoneNumber: string;
}) {
  const apiKey = process.env.PAYMOB_API_KEY;
  const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID);
  const iframeId = process.env.PAYMOB_IFRAME_ID;
  if (!apiKey || !Number.isSafeInteger(integrationId) || integrationId <= 0 || !iframeId) throw new Error("Paymob credentials are incomplete.");

  const auth = await paymobPost<PaymobAuthResponse>("auth/tokens", { api_key: apiKey });
  if (!auth.token) throw new Error("Paymob authentication failed.");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!appUrl || !/^https:\/\//i.test(appUrl)) throw new Error("A public HTTPS app URL is required for Paymob checkout.");

  const order = await paymobPost<PaymobOrderResponse>("ecommerce/orders", {
    auth_token: auth.token, delivery_needed: false, amount_cents: input.amountCents,
    currency: input.currency, merchant_order_id: input.orderId, items: [],
  });
  if (!order.id) throw new Error("Paymob did not create an order.");
  const paymentKey = await paymobPost<PaymobPaymentKeyResponse>("acceptance/payment_keys", {
    auth_token: auth.token, amount_cents: input.amountCents, expiration: 3600,
    order_id: order.id,
    billing_data: {
      email: input.email, first_name: input.firstName, last_name: input.lastName,
      phone_number: input.phoneNumber, apartment: "NA", floor: "NA", street: "NA",
      building: "NA", shipping_method: "NA", postal_code: "NA", city: "Cairo",
      country: "EG", state: "Cairo",
    },
    currency: input.currency, integration_id: integrationId, lock_order_when_paid: true,
    callback_url: `${appUrl}/api/webhooks/paymob?merchant_order_id=${encodeURIComponent(input.orderId)}`,
    redirect_url: `${appUrl}/api/webhooks/paymob?merchant_order_id=${encodeURIComponent(input.orderId)}`,
  });
  if (!paymentKey.token) throw new Error("Paymob did not create a payment key.");
  return {
    orderId: String(order.id),
    iframeUrl: `https://accept.paymob.com/api/acceptance/iframes/${encodeURIComponent(iframeId)}?payment_token=${encodeURIComponent(paymentKey.token)}`,
  };
}
