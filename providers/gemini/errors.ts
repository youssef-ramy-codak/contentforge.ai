import { ProviderError } from "@/providers/shared";
import { mapGeminiError } from "@/providers/gemini/mapper";

export function classifyGeminiHttpError(status: number, body: string): ProviderError {
  if (status === 400 || status === 403) {
    return new ProviderError(mapGeminiError(status, body), "INVALID_KEY", status);
  }
  if (status === 429) {
    return new ProviderError(mapGeminiError(status, body), "RATE_LIMIT", status);
  }
  return new ProviderError(mapGeminiError(status, body), "PROVIDER", status);
}
