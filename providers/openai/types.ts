export type OpenAiChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type OpenAiChatCompletionResponse = {
  id: string;
  model: string;
  choices: Array<{
    index: number;
    finish_reason: string | null;
    message: { role: string; content: string | null };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
};
