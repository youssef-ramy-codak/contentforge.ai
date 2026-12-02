export const siteConfig = {
  name: "ContentForge",
  tagline: "Forge content that ships.",
  description:
    "AI content studio for Short Video Scripts, Long Video Scripts, and Social Posts — with your own AI keys.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  email: "hello@contentforge.app",
} as const;

export const TOOL_TYPES = [
  "short_video_script",
  "long_video_script",
  "social_post",
] as const;

export type ToolType = (typeof TOOL_TYPES)[number];

export const AI_PROVIDERS = [
  "openai",
  "google-gemini",
  "anthropic",
  "grok",
  "groq",
  "openrouter",
  "deepseek",
  "mistral",
  "together",
] as const;

export type AiProviderId = (typeof AI_PROVIDERS)[number];

export const OUTPUT_LANGUAGES = [
  "en",
  "ar_msa",
  "ar_egyptian",
  "ar_saudi",
  "ar_levantine",
  "ar_moroccan",
] as const;

export type OutputLanguage = (typeof OUTPUT_LANGUAGES)[number];

export const APP_LANGUAGES = ["en", "ar"] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export const THEMES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEMES)[number];
