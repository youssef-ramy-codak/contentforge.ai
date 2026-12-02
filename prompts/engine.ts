import type { OutputLanguage, ToolType } from "@/lib/constants";
import { BASE_PROMPT } from "@/prompts/base";
import { buildLanguageRules } from "@/prompts/base/language-rules";
import { SOCIAL_POST_SYSTEM_PROMPT } from "@/prompts/social_post/system";
import { SHORT_VIDEO_SYSTEM_PROMPT } from "@/prompts/short_video_script/system";
import { LONG_VIDEO_SYSTEM_PROMPT } from "@/prompts/long_video_script/system";
import {
  buildAudienceRules,
  buildFormattingRules,
  buildOutputRules,
  buildPlatformRules,
  buildUserRequest,
  buildUserSettingsBlock,
} from "@/prompts/layers";

export type PromptLayers = {
  base: string;
  tool: string;
  languageRules: string;
  platformRules: string;
  audienceRules: string;
  formattingRules: string;
  outputRules: string;
  userSettings: string;
  userRequest: string;
};

export type ComposePromptInput = {
  toolType: ToolType;
  outputLanguage: OutputLanguage;
  toolSettings: Record<string, unknown>;
  userTopic: string;
};

export type ComposedPrompt = {
  systemPrompt: string;
  userPrompt: string;
  layers: PromptLayers;
};

function toolPrompt(toolType: ToolType): string {
  switch (toolType) {
    case "social_post":
      return SOCIAL_POST_SYSTEM_PROMPT;
    case "short_video_script":
      return SHORT_VIDEO_SYSTEM_PROMPT;
    case "long_video_script":
      return LONG_VIDEO_SYSTEM_PROMPT;
    default: {
      const _exhaustive: never = toolType;
      return _exhaustive;
    }
  }
}

/**
 * Prompt Engine — fixed layer order (Master Prompt §11):
 * Base -> Tool -> Language -> Platform -> Audience -> Formatting
 * -> Output -> User Settings -> User Request
 */
export function composePrompt(input: ComposePromptInput): ComposedPrompt {
  const topic = input.userTopic.trim();
  if (!topic) {
    throw new Error("Topic is required");
  }

  const platform =
    typeof input.toolSettings.platform === "string"
      ? input.toolSettings.platform
      : undefined;
  const audience =
    typeof input.toolSettings.audience === "string"
      ? input.toolSettings.audience
      : typeof input.toolSettings.targetAudience === "string"
        ? input.toolSettings.targetAudience
        : undefined;

  const layers: PromptLayers = {
    base: BASE_PROMPT,
    tool: toolPrompt(input.toolType),
    languageRules: buildLanguageRules(input.outputLanguage),
    platformRules: buildPlatformRules({
      toolType: input.toolType,
      platform,
    }),
    audienceRules: buildAudienceRules(audience),
    formattingRules: buildFormattingRules(input.toolType),
    outputRules: buildOutputRules(input.toolType),
    userSettings: buildUserSettingsBlock({
      ...input.toolSettings,
      output_language: input.outputLanguage,
    }),
    userRequest: buildUserRequest(topic),
  };

  const systemPrompt = [
    layers.base,
    layers.tool,
    layers.languageRules,
    layers.platformRules,
    layers.audienceRules,
    layers.formattingRules,
    layers.outputRules,
    layers.userSettings,
  ].join("\n\n");

  return {
    systemPrompt,
    userPrompt: layers.userRequest,
    layers,
  };
}
