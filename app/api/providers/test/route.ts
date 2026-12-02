import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/security/encryption";
import { ensureProvidersRegistered, getProvider } from "@/providers";
import { testProviderSchema } from "@/lib/validation/providers";
import { jsonError, jsonOk } from "@/lib/api/response";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = testProviderSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  ensureProvidersRegistered();
  const impl = getProvider(parsed.data.provider);
  if (!impl) return jsonError("Provider not supported yet", 400);

  let apiKey = parsed.data.apiKey ?? "";

  if (!apiKey && parsed.data.providerRowId) {
    const { data, error } = await supabase
      .from("user_providers")
      .select("encrypted_key, user_id")
      .eq("id", parsed.data.providerRowId)
      .single();

    if (error || !data || data.user_id !== user.id) {
      return jsonError("Provider not found", 404);
    }
    try {
      apiKey = decryptSecret(data.encrypted_key);
    } catch {
      return jsonError("Could not decrypt stored key", 500);
    }
  }

  try {
    const ok = await impl.validateApiKey(apiKey);
    if (!ok) return jsonOk({ ok: false, status: "invalid" });

    // One real generate() call to prove the interface end-to-end
    const result = await impl.generate(apiKey, {
      model: "",
      systemPrompt: "Reply with exactly: OK",
      userPrompt: "Ping",
    });

    return jsonOk({
      ok: true,
      status: "valid",
      sample: result.content.slice(0, 80),
      model: result.model,
      // never echo key
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Test failed";
    return jsonOk({ ok: false, status: "invalid", message });
  }
}
