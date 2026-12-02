import { createClient } from "@/lib/supabase/server";

export type ResolvedProvider = {
  id: string;
  provider: string;
  encrypted_key?: string;
  raw_key?: string;
  default_model: string;
  is_default: boolean;
  status: string;
  is_trial?: boolean;
};

// This list rotates on OpenRouter — verify against https://openrouter.ai/api/v1/models (filter price=0) before adding new entries, and re-check quarterly.
export const TRIAL_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "openai/gpt-oss-20b:free",
  "qwen/qwen3-coder:free",
];

export async function resolveUserProvider(
  userId: string,
  preferredProviderId?: string
): Promise<ResolvedProvider> {
  const supabase = await createClient();

  if (preferredProviderId) {
    const { data, error } = await supabase
      .from("user_providers")
      .select("id, provider, encrypted_key, default_model, is_default, status")
      .eq("user_id", userId)
      .eq("id", preferredProviderId)
      .maybeSingle();

    if (!error && data) {
      return data;
    }
  }

  const { data, error } = await supabase
    .from("user_providers")
    .select("id, provider, encrypted_key, default_model, is_default, status")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    const sharedKey = process.env.OPENROUTER_SHARED_KEY;
    if (sharedKey) {
      return {
        id: "shared-trial-key",
        provider: "openrouter",
        raw_key: sharedKey,
        default_model: TRIAL_MODELS[0] || "meta-llama/llama-3.3-70b-instruct:free",
        is_default: true,
        status: "active",
        is_trial: true,
      };
    }
    throw new Error("No AI provider connected. Add one in Provider Settings.");
  }

  return data;
}
