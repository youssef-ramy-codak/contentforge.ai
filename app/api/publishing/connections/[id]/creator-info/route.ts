import { jsonError, jsonOk } from "@/lib/api/response";
import { ensureConnectorsRegistered, getConnector } from "@/lib/connectors";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { getDecryptedTokens } from "@/services/publishing";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  const svc = createServiceClient();
  const { data: connection, error } = await svc
    .from("platform_connections_safe")
    .select("id, platform, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return jsonError(error.message, 500);
  if (!connection) return jsonError("Connection not found", 404);
  if (connection.platform !== "tiktok") return jsonError("Creator settings are only available for TikTok", 400);
  if (connection.status !== "active") return jsonError("Reconnect this TikTok account before publishing", 409);

  ensureConnectorsRegistered();
  const connector = getConnector("tiktok");
  if (!connector.fetchCreatorInfo) return jsonError("TikTok creator settings are unavailable", 501);

  try {
    const tokens = await getDecryptedTokens(connection.id);
    const creatorInfo = await connector.fetchCreatorInfo(tokens.accessToken);
    return jsonOk({ creatorInfo });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load TikTok creator settings";
    return jsonError(message, 400);
  }
}
