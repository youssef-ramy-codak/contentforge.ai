import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { jsonError, jsonOk } from "@/lib/api/response";
import { TOOL_TYPES, type ToolType } from "@/lib/constants";
import { rateLimit } from "@/lib/security/rate-limit";
import { decryptSecret } from "@/lib/security/encryption";
import { ensureProvidersRegistered, getProvider } from "@/providers";
import { SHORT_VIDEO_TITLES_PROMPT } from "@/prompts/short_video_script/titles";
import { LONG_VIDEO_TITLES_PROMPT } from "@/prompts/long_video_script/titles";
import { SOCIAL_POST_TITLES_PROMPT } from "@/prompts/social_post/titles";
import { getBillingStatus } from "@/lib/billing/status";
import { validateModel } from "@/lib/providers/validation";
import { normalizeProviderError } from "@/lib/providers/errorMap";
import { resolveUserProvider, TRIAL_MODELS } from "@/lib/providers/resolve";

const suggestTitlesSchema = z.object({
  niche: z.string().min(1).max(500),
  outputLanguage: z.string(),
  providerId: z.string().uuid().optional(),
  model: z.string().max(120).optional(),
});

const titlesResponseSchema = z.object({
  titles: z.array(z.string()).length(10),
});

function getTitlePrompt(toolType: ToolType): string {
  switch (toolType) {
    case "social_post":
      return SOCIAL_POST_TITLES_PROMPT;
    case "short_video_script":
      return SHORT_VIDEO_TITLES_PROMPT;
    case "long_video_script":
      return LONG_VIDEO_TITLES_PROMPT;
    default: {
      const _exhaustive: never = toolType;
      return _exhaustive;
    }
  }
}

// resolveUserProvider logic moved to lib/providers/resolve.ts

export async function POST(
  request: Request,
  { params }: { params: Promise<{ toolType: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { toolType: rawToolType } = await params;
  const toolType = rawToolType as ToolType;
  if (!TOOL_TYPES.includes(toolType)) {
    return jsonError("Invalid tool type", 400);
  }

  const limited = rateLimit(`suggest-titles:${user.id}`, 20, 60_000);
  if (!limited.ok) {
    return jsonError("Rate limit exceeded. Try again shortly.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = suggestTitlesSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const { niche, outputLanguage, providerId, model } = parsed.data;

  // Check billing status - title suggestions use lighter weight (0.1x)
  const billing = await getBillingStatus(user.id);
  if (billing.generationsUsed >= billing.generationsLimit) {
    return jsonError(
      `Monthly generation limit reached (${billing.generationsLimit}). Upgrade your plan in Billing to continue.`,
      403
    );
  }

  let row;
  try {
    row = await resolveUserProvider(user.id, providerId);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Failed to resolve provider", 400);
  }
  
  const apiKey = row.is_trial ? row.raw_key! : decryptSecret(row.encrypted_key!);

  ensureProvidersRegistered();
  const provider = getProvider(row.provider);
  if (!provider) {
    return jsonError(`Provider '${row.provider}' is not available`, 400);
  }

  const systemPrompt = getTitlePrompt(toolType);
  const userPrompt = `Niche: ${niche}\nOutput Language: ${outputLanguage}`;

  let selectedModel = model || row.default_model || "";
  if (row.is_trial) {
    if (selectedModel && !TRIAL_MODELS.includes(selectedModel)) {
      return jsonError("عفواً، لا يمكنك استخدام النماذج المدفوعة في الفترة التجريبية المجانية. الرجاء إضافة مفتاح API الخاص بك للوصول لكافة النماذج.", 403);
    }
    if (!selectedModel) {
      selectedModel = TRIAL_MODELS[0] || "meta-llama/llama-3.3-70b-instruct:free";
    }
  }

  let result;
  
  try {
    // Skip API validation for trial — TRIAL_MODELS whitelist is the authority.
    if (selectedModel && !row.is_trial) {
      await validateModel(provider, apiKey, selectedModel);
    }
    result = await provider.generate(apiKey, {
      model: selectedModel,
      systemPrompt,
      userPrompt,
    });
  } catch (err: unknown) {
    return jsonError(normalizeProviderError(err), 500);
  }

  // Parse and validate the JSON response
  let parsedTitles: { titles: string[] };
  try {
    const cleanedContent = result.content.replace(/```json/gi, "").replace(/```/g, "").trim();
    parsedTitles = JSON.parse(cleanedContent);
  } catch {
    return jsonError("Failed to parse title suggestions. Please try again.", 500);
  }

  const validated = titlesResponseSchema.safeParse(parsedTitles);
  if (!validated.success) {
    return jsonError("Invalid title suggestions format. Expected exactly 10 titles.", 500);
  }

  // Track usage at lighter weight (0.1x) for title suggestions
  const periodStart = new Date();
  periodStart.setUTCDate(1);
  periodStart.setUTCHours(0, 0, 0, 0);
  const period = periodStart.toISOString().slice(0, 10);

  try {
    await supabase.rpc("increment_title_usage", {
      p_user_id: user.id,
      p_period_start: period,
    });
  } catch {
    // best-effort anti-abuse counter
  }

  return jsonOk({
    titles: validated.data.titles,
    provider: row.provider,
    model: result.model,
  });
}
