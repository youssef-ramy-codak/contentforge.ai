import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const openrouterProvider = createOpenAiCompatibleProvider({
  id: "openrouter",
  baseUrl: "https://openrouter.ai/api/v1",

  // Default: 100% free, no credits needed
  defaultModel: "meta-llama/llama-3.3-70b-instruct:free",

  models: [
    // ── Free models (no credits required) ──────────────────────
    {
      id: "meta-llama/llama-3.3-70b-instruct:free",
      label: "✦ Llama 3.3 70B — مجاني",
    },
    {
      id: "openai/gpt-oss-20b:free",
      label: "✦ GPT OSS 20B — مجاني",
    },
    {
      id: "qwen/qwen3-coder:free",
      label: "✦ Qwen 3 Coder — مجاني",
    },
    // ── Paid models (requires OpenRouter credits) ───────────────
    {
      id: "google/gemini-2.0-flash-001",
      label: "Gemini 2.0 Flash (مدفوع)",
    },
    {
      id: "openai/gpt-4o-mini",
      label: "GPT-4o Mini (مدفوع)",
    },
    {
      id: "anthropic/claude-sonnet-4",
      label: "Claude Sonnet 4 (مدفوع)",
    },
  ],

  authHeader: (apiKey) => ({
    Authorization: `Bearer ${apiKey}`,
    "HTTP-Referer": appUrl,
    "X-Title": "ContentForge",
  }),
});
