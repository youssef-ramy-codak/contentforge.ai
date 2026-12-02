export type GenerateRequest = {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  stream?: boolean;
  maxTokens?: number;
};

export type GenerateResult = {
  content: string;
  tokensUsed?: number;
  model: string;
  finishReason?: string;
};

export type StreamChunk = {
  delta: string;
  done: boolean;
};

export type ProviderModel = {
  id: string;
  label: string;
  contextWindow?: number;
};

/**
 * Unified AI provider contract.
 * Every provider under /providers must implement this interface.
 * Adding a provider must never require changing existing ones.
 */
export interface AiProvider {
  readonly id: string;
  validateApiKey(apiKey: string): Promise<boolean>;
  listModels(apiKey: string): Promise<ProviderModel[]>;
  generate(apiKey: string, request: GenerateRequest): Promise<GenerateResult>;
  stream(
    apiKey: string,
    request: GenerateRequest,
  ): AsyncIterable<StreamChunk>;
  healthCheck(apiKey: string): Promise<boolean>;
}
