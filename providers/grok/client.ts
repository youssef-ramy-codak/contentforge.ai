import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

export const grokProvider = createOpenAiCompatibleProvider({
  id: "grok",
  baseUrl: "https://api.x.ai/v1",
  defaultModel: "grok-2-latest",
  models: [
    { id: "grok-2-latest", label: "Grok 2" },
    { id: "grok-3-mini", label: "Grok 3 Mini" },
  ],
});
