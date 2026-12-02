import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/security/encryption";
import { composePrompt } from "@/prompts/engine";
import { ensureProvidersRegistered, getProvider } from "@/providers";
import { getBillingStatus } from "@/lib/billing/status";
import type { ToolType, OutputLanguage } from "@/lib/constants";
import { validateModel } from "@/lib/providers/validation";
import { normalizeProviderError } from "@/lib/providers/errorMap";
import { resolveUserProvider, TRIAL_MODELS } from "@/lib/providers/resolve";

export type GenerateInput = {
  toolType: ToolType;
  outputLanguage: OutputLanguage;
  toolSettings: Record<string, unknown>;
  topic: string;
  title?: string;
  providerId?: string;
  model?: string;
};

export type GenerateOutput = {
  conversationId: string;
  content: string;
  provider: string;
  model: string;
  tokensUsed?: number;
};

// resolveUserProvider logic moved to lib/providers/resolve.ts

export async function generateContent(
  userId: string,
  input: GenerateInput,
): Promise<GenerateOutput> {
  const billing = await getBillingStatus(userId);
  if (billing.generationsUsed >= billing.generationsLimit) {
    throw new Error(
      `Monthly generation limit reached (${billing.generationsLimit}). Upgrade your plan in Billing to continue.`,
    );
  }

  const row = await resolveUserProvider(userId, input.providerId);
  const apiKey = row.is_trial ? row.raw_key! : decryptSecret(row.encrypted_key!);

  ensureProvidersRegistered();
  const provider = getProvider(row.provider);
  if (!provider) {
    throw new Error(`Provider '${row.provider}' is not available`);
  }

  const composed = composePrompt({
    toolType: input.toolType,
    outputLanguage: input.outputLanguage,
    toolSettings: input.toolSettings,
    userTopic: input.topic,
  });

  let model = input.model || row.default_model || "";
  
  if (row.is_trial) {
    // Force valid free model if they try to bypass it
    if (model && !TRIAL_MODELS.includes(model)) {
      throw new Error("عفواً، لا يمكنك استخدام النماذج المدفوعة في الفترة التجريبية المجانية. الرجاء إضافة مفتاح API الخاص بك للوصول لكافة النماذج.");
    }
    if (!model) {
      model = TRIAL_MODELS[0] || "meta-llama/llama-3.3-70b-instruct:free";
    }
  }

  let result;
  try {
    // Skip API validation for trial — TRIAL_MODELS whitelist is the authority.
    // Calling listModels on the shared key is noisy and can fail if a model
    // has been temporarily delisted even though it still works.
    if (model && !row.is_trial) {
      await validateModel(provider, apiKey, model);
    }
    result = await provider.generate(apiKey, {
      model,
      systemPrompt: composed.systemPrompt,
      userPrompt: composed.userPrompt,
    });
  } catch (err: unknown) {
    throw new Error(normalizeProviderError(err));
  }

  const supabase = await createClient();
  const title =
    input.title?.trim() ||
    input.topic.trim().slice(0, 80) ||
    `${input.toolType} draft`;

  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .insert({
      user_id: userId,
      tool_type: input.toolType,
      title,
      provider_used: row.provider,
      model_used: result.model,
      output_language: input.outputLanguage,
      tool_settings: {
        ...input.toolSettings,
        output_language: input.outputLanguage,
        topic: input.topic,
        // Save niche and selected_title if present (from title suggestions flow)
        ...(input.toolSettings.niche ? { niche: input.toolSettings.niche } : {}),
        ...(input.toolSettings.selectedTitle ? { selected_title: input.toolSettings.selectedTitle } : {}),
      } as Record<string, unknown>,
    })
    .select("id")
    .single();

  if (convError || !conversation) {
    throw new Error("Failed to save conversation");
  }

  const { error: msgError } = await supabase.from("messages").insert([
    {
      conversation_id: conversation.id,
      role: "user",
      content: input.topic,
    },
    {
      conversation_id: conversation.id,
      role: "assistant",
      content: result.content,
      tokens_used: result.tokensUsed ?? null,
    },
  ]);

  if (msgError) {
    throw new Error("Failed to save messages");
  }

  // Soft usage counter (anti-abuse) — best effort
  // periodStart is already plan-aware (48h for Free, monthly for Pro/Agency)
  const period = billing.periodStart;

  try {
    await supabase.rpc("increment_usage", {
      p_user_id: userId,
      p_period_start: period,
    });
  } catch {
    // best-effort anti-abuse counter
  }

  return {
    conversationId: conversation.id,
    content: result.content,
    provider: row.provider,
    model: result.model,
    tokensUsed: result.tokensUsed,
  };
}
