import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateContent } from "@/services/generate";
import { jsonError, jsonOk } from "@/lib/api/response";
import {
  socialPostSettingsSchema,
  shortVideoSettingsSchema,
  longVideoSettingsSchema,
} from "@/tools/schemas";
import { TOOL_TYPES } from "@/lib/constants";
import { rateLimit } from "@/lib/security/rate-limit";

const baseSchema = z.object({
  toolType: z.enum(TOOL_TYPES),
  providerId: z.string().uuid().optional(),
  model: z.string().max(120).optional(),
  settings: z.record(z.string(), z.unknown()),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const limited = rateLimit(`generate:${user.id}`, 30, 60_000);
  if (!limited.ok) {
    return jsonError("Rate limit exceeded. Try again shortly.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = baseSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const { toolType, providerId, model, settings } = parsed.data;

  let topic = "";
  let outputLanguage;
  let toolSettings: Record<string, unknown>;

  try {
    if (toolType === "social_post") {
      const s = socialPostSettingsSchema.parse(settings);
      topic = s.topic;
      outputLanguage = s.outputLanguage;
      toolSettings = s;
    } else if (toolType === "short_video_script") {
      const s = shortVideoSettingsSchema.parse(settings);
      topic = s.topic;
      outputLanguage = s.outputLanguage;
      toolSettings = s;
    } else {
      const s = longVideoSettingsSchema.parse(settings);
      topic = s.topic;
      outputLanguage = s.outputLanguage;
      toolSettings = s;
    }
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.issues[0]?.message ?? "Invalid settings"
        : "Invalid settings";
    return jsonError(message, 400);
  }

  try {
    const result = await generateContent(user.id, {
      toolType,
      outputLanguage,
      toolSettings,
      topic,
      providerId,
      model,
    });
    return jsonOk(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Generation failed";
    return jsonError(message, 400);
  }
}
