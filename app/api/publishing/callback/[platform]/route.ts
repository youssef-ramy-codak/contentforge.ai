import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { ensureConnectorsRegistered } from "@/lib/connectors";
import { getConnector } from "@/lib/connectors/registry";
import { toUserMessage } from "@/lib/connectors/errors";
import { savePlatformConnection } from "@/services/publishing";
import { createServiceClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/security/encryption";
import type { PlatformName } from "@/lib/connectors/types";

const VALID_PLATFORMS: PlatformName[] = [
  "instagram",
  "facebook",
  "threads",
  "tiktok",
  "youtube",
  "linkedin",
];

export async function GET(
  request: Request,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { platform } = await params;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const base = `${appUrl}/dashboard/publishing/connections`;

  const redirect = (params: Record<string, string>) => {
    const qs = new URLSearchParams(params);
    return NextResponse.redirect(`${base}?${qs.toString()}`);
  };

  if (!VALID_PLATFORMS.includes(platform as PlatformName)) {
    return redirect({ error: "Unknown platform" });
  }

  ensureConnectorsRegistered();
  const connector = getConnector(platform as PlatformName);

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (!state) {
    return redirect({ error: "Missing code or state parameter" });
  }

  const svc = createServiceClient();
  const stateHash = createHash("sha256").update(state).digest("hex");
  const { data, error } = await svc.rpc("consume_publish_oauth_state", {
    p_state_hash: stateHash,
    p_platform: platform,
  });
  const consumed = Array.isArray(data) ? data[0] : null;
  if (error || !consumed) return redirect({ error: "Invalid, expired, or already used authorization state. Please try again." });
  const userId: string | null = consumed.user_id;
  const codeVerifier = decryptSecret(consumed.code_verifier_encrypted);
  if (oauthError) return redirect({ error: `Authorization denied: ${oauthError}` });
  if (!code) return redirect({ error: "Missing code parameter" });

  try {
    // 1) Exchange code → access token (+ optional refresh token)
    const tokens = await connector.exchangeCodeForToken(code, codeVerifier);

    // 2) Fetch linked account info (id, name, avatar)
    let accountId = "";
    let accountName: string | null = null;
    let accountAvatar: string | null = null;
    let accountAccessToken: string | undefined;
    let accountTokenExpiresAt: Date | undefined;
    if (connector.fetchAccountInfo) {
      const info = await connector.fetchAccountInfo(tokens.accessToken);
      accountId = info.id;
      accountName = info.name;
      accountAvatar = info.avatarUrl ?? null;
      accountAccessToken = info.accessToken;
      accountTokenExpiresAt = info.expiresAt;
    } else {
      throw new Error(`fetchAccountInfo is not implemented for ${platform}`);
    }

    // 3) Encrypt tokens + save connection (upsert on unique account)
    const saved = await savePlatformConnection({
      userId: userId!,
      platform: platform as PlatformName,
      platformAccountId: accountId,
      platformAccountName: accountName,
      platformAccountAvatarUrl: accountAvatar,
      accessToken: accountAccessToken ?? tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: accountAccessToken ? accountTokenExpiresAt : tokens.expiresAt,
      scopes: tokens.scopes,
    });

    // Log the persisted row so failures in the DB write are visible in the
    // server logs (this is the exact point where silent drops used to happen).
    console.log(`[publishing-callback:${platform}] connection saved`, {
      connectionId: (saved as { id?: string } | null)?.id ?? null,
      accountId,
      accountName,
      platform,
    });

    // Success → back to the Connections page with a visible success signal.
    // The platform name is the value so the client can show a friendly toast.
    return redirect({ success: platform });
  } catch (err) {
    console.error(`[publishing-callback:${platform}]`, err);
    const message = toUserMessage(platform, err);
    // URLSearchParams percent-encodes automatically; the client reads it decoded.
    return redirect({ error: message });
  }
}
