import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/security/encryption";
import { ensureProvidersRegistered, getProvider } from "@/providers";
import { jsonError, jsonOk } from "@/lib/api/response";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const providerRowId = searchParams.get("providerId");
  if (!providerRowId) return jsonError("providerId is required", 400);

  const { data: row, error } = await supabase
    .from("user_providers")
    .select("id, provider, encrypted_key, default_model, status")
    .eq("id", providerRowId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !row) return jsonError("Provider not found", 404);

  let apiKey: string;
  try {
    apiKey = decryptSecret(row.encrypted_key);
  } catch {
    return jsonError("Could not decrypt stored key", 500);
  }

  ensureProvidersRegistered();
  const impl = getProvider(row.provider);
  if (!impl) return jsonError("Provider not supported", 400);

  try {
    const models = await impl.listModels(apiKey);
    return jsonOk({
      provider: row.provider,
      defaultModel: row.default_model,
      models,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list models";
    return jsonError(message, 400);
  }
}
