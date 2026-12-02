import { ProviderError, assertApiKey } from "@/providers/shared";
import { mapGeminiError } from "@/providers/gemini/mapper";
import { GEMINI_DEFAULT_MODEL } from "@/providers/gemini/models";

export async function validateGeminiKey(apiKey: string): Promise<boolean> {
  assertApiKey(apiKey);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_DEFAULT_MODEL}?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (res.status === 400 || res.status === 403) return false;
  if (!res.ok) {
    const body = await res.text();
    throw new ProviderError(mapGeminiError(res.status, body), "PROVIDER", res.status);
  }
  return true;
}
