import { createServiceClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/security/encryption";
import type { Connection } from "./types";

export async function loadConnection(connectionId: string): Promise<Connection> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("platform_connections")
    .select("id, platform, platform_account_id, access_token_encrypted, refresh_token_encrypted, token_expires_at")
    .eq("id", connectionId)
    .single();
  if (error || !data) throw new Error("Publishing connection not found");
  return {
    id: data.id,
    platform: data.platform,
    accountId: data.platform_account_id,
    accessToken: decryptSecret(data.access_token_encrypted),
    refreshToken: data.refresh_token_encrypted ? decryptSecret(data.refresh_token_encrypted) : null,
    expiresAt: data.token_expires_at ? new Date(data.token_expires_at) : null,
  };
}
