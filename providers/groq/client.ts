import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

export const groqProvider = createOpenAiCompatibleProvider({
  id: "groq",
  baseUrl: "https://api.groq.com/openai/v1",
  defaultModel: "llama-3.3-70b-versatile",
  models: [
    { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B" },
    { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant" },
  ],
});
