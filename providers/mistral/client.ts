import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

export const mistralProvider = createOpenAiCompatibleProvider({
  id: "mistral",
  baseUrl: "https://api.mistral.ai/v1",
  defaultModel: "mistral-small-latest",
  models: [
    { id: "mistral-small-latest", label: "Mistral Small" },
    { id: "mistral-large-latest", label: "Mistral Large" },
  ],
});
