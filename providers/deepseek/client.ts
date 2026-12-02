import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

export const deepseekProvider = createOpenAiCompatibleProvider({
  id: "deepseek",
  baseUrl: "https://api.deepseek.com",
  defaultModel: "deepseek-chat",
  models: [
    { id: "deepseek-chat", label: "DeepSeek Chat" },
    { id: "deepseek-reasoner", label: "DeepSeek Reasoner" },
  ],
});
