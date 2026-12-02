import { ProviderError, assertApiKey } from "@/providers/shared";
import { mapOpenAiError } from "@/providers/openai/mapper";

export async function validateOpenAiKey(apiKey: string): Promise<boolean> {
  assertApiKey(apiKey);
  const res = await fetch("https://api.openai.com/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (res.status === 401) return false;
  if (!res.ok) {
    const body = await res.text();
    throw new ProviderError(mapOpenAiError(res.status, body), "PROVIDER", res.status);
  }
  return true;
}
