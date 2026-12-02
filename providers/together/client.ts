import { createOpenAiCompatibleProvider } from "@/providers/openai-compatible";

export const togetherProvider = createOpenAiCompatibleProvider({
  id: "together",
  baseUrl: "https://api.together.xyz/v1",
  defaultModel: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
  models: [
    {
      id: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
      label: "Llama 3.1 70B Turbo",
    },
  ],
});
