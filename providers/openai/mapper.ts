import type { GenerateRequest } from "@/providers/types";
import type { OpenAiChatMessage } from "@/providers/openai/types";

export function toOpenAiMessages(request: GenerateRequest): OpenAiChatMessage[] {
  return [
    { role: "system", content: request.systemPrompt },
    { role: "user", content: request.userPrompt },
  ];
}

/** OpenAI returns 429 for both rate limiting and exhausted billing quota —
 * distinguish them via the error code in the body so users aren't told to
 * "wait and retry" when the real fix is adding funds to their account. */
export function isOpenAiInsufficientQuota(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as { error?: { code?: string; type?: string } };
    return (
      parsed.error?.code === "insufficient_quota" ||
      parsed.error?.type === "insufficient_quota"
    );
  } catch {
    return false;
  }
}

export function mapOpenAiError(status: number, body: string): string {
  if (status === 401) return "OpenAI API key is invalid";
  if (status === 429) {
    return isOpenAiInsufficientQuota(body)
      ? "OpenAI account has run out of credits"
      : "OpenAI rate limit exceeded";
  }
  if (status >= 500) return "OpenAI service error";
  return `OpenAI request failed (${status}): ${body.slice(0, 200)}`;
}
