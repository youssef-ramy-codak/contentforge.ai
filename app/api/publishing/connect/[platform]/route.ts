import { createHash, randomBytes } from "node:crypto";
import { jsonOk, jsonError } from "@/lib/api/response";
import { ensureConnectorsRegistered } from "@/lib/connectors";
import { getConnector } from "@/lib/connectors/registry";
import { createClient } from "@/lib/supabase/server";
import { toUserMessage } from "@/lib/connectors/errors";
import { createServiceClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/security/encryption";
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
  _request: Request,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { platform } = await params;

  if (!VALID_PLATFORMS.includes(platform as PlatformName)) {
    return jsonError(`Unsupported platform: ${platform}`, 400);
  }

  // OAuth state must be bound to the authenticated user so the callback
  // knows which account owns the connection.
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonError("Unauthorized", 401);
  }

  ensureConnectorsRegistered();
  const connector = getConnector(platform as PlatformName);

  try {
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const svc = createServiceClient();
    const { error } = await svc.from("publish_oauth_states").insert({
      user_id: user.id,
      platform,
      state_hash: createHash("sha256").update(state).digest("hex"),
      code_verifier_encrypted: encryptSecret(verifier),
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw error;
    return jsonOk({ url: connector.getAuthUrl(state, platform === "youtube" ? challenge : undefined) });
  } catch (error) {
    // Missing client id/secret or an unusable redirect URI: tell the user why.
    console.error(`[publishing-connect:${platform}]`, error);
    return jsonError(toUserMessage(platform, error), 500);
  }
}
