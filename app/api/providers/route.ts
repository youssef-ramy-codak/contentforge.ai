import { createClient } from "@/lib/supabase/server";
import { encryptSecret, last4 } from "@/lib/security/encryption";
import { ensureProvidersRegistered, getProvider } from "@/providers";
import { saveProviderSchema } from "@/lib/validation/providers";
import { jsonError, jsonOk } from "@/lib/api/response";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { data, error } = await supabase
    .from("user_providers_safe")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    const missing =
      error.code === "PGRST205" ||
      error.message.toLowerCase().includes("could not find the table");
    return jsonError(
      missing
        ? "Database schema missing. Run supabase/APPLY_NOW.sql in the Supabase SQL Editor."
        : `Failed to load providers: ${error.message}`,
      500,
    );
  }
  return jsonOk({ providers: data ?? [] });
}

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

  const parsed = saveProviderSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const apiKey = parsed.data.apiKey.trim();
  const { provider, defaultModel, isDefault } = parsed.data;

  if (apiKey.length < 8) {
    return jsonError("API key is too short", 400);
  }

  ensureProvidersRegistered();
  const impl = getProvider(provider);
  if (!impl) return jsonError("Provider not supported yet", 400);

  let status: "valid" | "unverified" | "invalid" = "unverified";
  try {
    const valid = await impl.validateApiKey(apiKey);
    status = valid ? "valid" : "invalid";
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Validation failed";
    return jsonError(`Could not validate API key: ${msg}`, 400);
  }

  if (status === "invalid") {
    return jsonError(
      "API key was rejected by the provider. Check the key and try again.",
      400,
    );
  }

  let encryptedKey: string;
  try {
    encryptedKey = encryptSecret(apiKey);
  } catch {
    return jsonError(
      "Server encryption is not configured. Set ENCRYPTION_KEY in .env.local",
      500,
    );
  }

  if (isDefault) {
    await supabase
      .from("user_providers")
      .update({ is_default: false })
      .eq("user_id", user.id);
  }

  const { data, error } = await supabase
    .from("user_providers")
    .upsert(
      {
        user_id: user.id,
        provider,
        encrypted_key: encryptedKey,
        key_last4: last4(apiKey),
        default_model: defaultModel ?? null,
        is_default: isDefault ?? false,
        status,
        last_validated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,provider" },
    )
    .select(
      "id, provider, key_last4, is_default, default_model, status, last_validated_at, created_at",
    )
    .single();

  if (error) {
    const missing =
      error.code === "PGRST205" ||
      error.message.toLowerCase().includes("could not find the table") ||
      error.message.toLowerCase().includes("schema cache");
    return jsonError(
      missing
        ? "Database schema missing. Run supabase/APPLY_NOW.sql in the Supabase SQL Editor, then try again."
        : `Failed to save provider: ${error.message}`,
      500,
    );
  }

  return jsonOk({ provider: data }, 201);
}
