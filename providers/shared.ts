import type {
  AiProvider,
  GenerateRequest,
  GenerateResult,
  ProviderModel,
  StreamChunk,
} from "@/providers/types";

export type { AiProvider, GenerateRequest, GenerateResult, ProviderModel, StreamChunk };

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "INVALID_KEY"
      | "RATE_LIMIT"
      | "NETWORK"
      | "PROVIDER"
      | "UNSUPPORTED"
      | "INSUFFICIENT_FUNDS",
    public readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export function assertApiKey(apiKey: string): void {
  if (!apiKey || apiKey.trim().length < 8) {
    throw new ProviderError("API key is missing or too short", "INVALID_KEY");
  }
}
