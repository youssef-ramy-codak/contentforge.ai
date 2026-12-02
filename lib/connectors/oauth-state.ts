import { createHmac, timingSafeEqual } from "crypto";

export interface OAuthStatePayload {
  platform: string;
  userId: string;
  ts: number;
}

function stateSecret(): string {
  const secret = process.env.OAUTH_STATE_SECRET ?? process.env.ENCRYPTION_KEY;
  if (!secret) {
    throw new Error("Missing OAUTH_STATE_SECRET or ENCRYPTION_KEY for OAuth state signing");
  }
  return secret;
}

/**
 * HMAC-SHA256 signed OAuth state (CSRF protection).
 * Format: base64url(payload).base64url(signature)
 */
export function signOAuthState(payload: OAuthStatePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", stateSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/**
 * Verify a signed OAuth state. Returns the payload or null on any
 * mismatch (bad signature, wrong platform, or expired after 10 minutes).
 */
export function verifyOAuthState(
  state: string,
  expectedPlatform: string
): OAuthStatePayload | null {
  try {
    const [body, sig] = state.split(".");
    if (!body || !sig) return null;

    const expected = createHmac("sha256", stateSecret()).update(body).digest();
    const provided = Buffer.from(sig, "base64url");
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as OAuthStatePayload;

    if (payload.platform !== expectedPlatform) return null;
    if (Date.now() - payload.ts > 10 * 60 * 1000) return null; // 10 min expiry

    return payload;
  } catch {
    return null;
  }
}
