import { ProviderError } from "@/providers/shared";
import { mapOpenAiError, isOpenAiInsufficientQuota } from "@/providers/openai/mapper";

export function classifyOpenAiHttpError(status: number, body: string): ProviderError {
  if (status === 401) return new ProviderError(mapOpenAiError(status, body), "INVALID_KEY", status);
  if (status === 429) {
    const code = isOpenAiInsufficientQuota(body) ? "INSUFFICIENT_FUNDS" : "RATE_LIMIT";
    return new ProviderError(mapOpenAiError(status, body), code, status);
  }
  return new ProviderError(mapOpenAiError(status, body), "PROVIDER", status);
}
