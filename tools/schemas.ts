import { z } from "zod";
import { OUTPUT_LANGUAGES } from "@/lib/constants";

export const outputLanguageSchema = z.enum(OUTPUT_LANGUAGES);

export const socialPostSettingsSchema = z.object({
  topic: z.string().min(3).max(2000),
  outputLanguage: outputLanguageSchema,
  platform: z.enum(["facebook", "instagram", "linkedin", "x", "threads"]),
  goal: z.enum(["sell", "engage", "educate", "awareness", "trend"]),
  tone: z.enum(["professional", "friendly", "bold", "formal", "witty"]),
  audience: z.string().max(500).optional().default(""),
  length: z.enum(["short", "medium", "long"]),
  ctaEnabled: z.boolean(),
  ctaAction: z.string().max(200).optional().default(""),
  emojiLevel: z.enum(["none", "light", "heavy"]),
  hashtags: z.enum(["auto", "manual", "none"]),
  manualHashtags: z.string().max(300).optional().default(""),
  niche: z.string().max(500).optional(),
  selectedTitle: z.string().max(2000).optional(),
});

export type SocialPostSettings = z.infer<typeof socialPostSettingsSchema>;

export const shortVideoSettingsSchema = z.object({
  topic: z.string().min(3).max(2000),
  outputLanguage: outputLanguageSchema,
  platform: z.enum(["tiktok", "instagram_reels", "youtube_shorts"]),
  duration: z.enum(["15", "30", "60", "90"]),
  hookStyle: z.enum(["shock", "question", "story", "fact", "problem", "challenge"]),
  voiceEnergy: z.enum(["high_energy", "calm", "funny", "storytelling"]),
  endingStyle: z.enum(["cta", "question", "cliffhanger", "summary"]),
  targetAudience: z.string().max(500).optional().default(""),
  niche: z.string().max(500).optional(),
  selectedTitle: z.string().max(2000).optional(),
});

export type ShortVideoSettings = z.infer<typeof shortVideoSettingsSchema>;

export const longVideoSettingsSchema = z.object({
  topic: z.string().min(3).max(2000),
  outputLanguage: outputLanguageSchema,
  duration: z.enum(["3", "5", "10", "15"]),
  voiceStyle: z.enum(["teacher", "friend", "professional", "storytelling", "funny"]),
  hookStyle: z.enum(["shock", "question", "story", "fact", "problem", "challenge"]),
  structureSections: z.number().int().min(2).max(8).default(4),
  targetAudience: z.string().max(500).optional().default(""),
  endingStyle: z.enum(["subscribe", "comment", "question", "summary"]),
  niche: z.string().max(500).optional(),
  selectedTitle: z.string().max(2000).optional(),
});

export type LongVideoSettings = z.infer<typeof longVideoSettingsSchema>;
