import type {
  AiProvider,
  GenerateRequest,
  GenerateResult,
  ProviderModel,
  StreamChunk,
} from "@/providers/types";
import { ProviderError, assertApiKey } from "@/providers/shared";
import { GEMINI_DEFAULT_MODEL, GEMINI_MODELS } from "@/providers/gemini/models";
import { toGeminiBody } from "@/providers/gemini/mapper";
import { validateGeminiKey } from "@/providers/gemini/validation";
import { classifyGeminiHttpError } from "@/providers/gemini/errors";
import type { GeminiGenerateContentResponse } from "@/providers/gemini/types";

async function geminiFetch(apiKey: string, model: string, stream: boolean, body: unknown) {
  const action = stream ? "streamGenerateContent" : "generateContent";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}?key=${encodeURIComponent(apiKey)}${stream ? "&alt=sse" : ""}`;
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ProviderError("Network error contacting Gemini", "NETWORK");
  }
}

export const geminiProvider: AiProvider = {
  id: "google-gemini",

  async validateApiKey(apiKey: string): Promise<boolean> {
    return validateGeminiKey(apiKey);
  },

  async listModels(_apiKey: string): Promise<ProviderModel[]> {
    return GEMINI_MODELS;
  },

  async generate(apiKey: string, request: GenerateRequest): Promise<GenerateResult> {
    assertApiKey(apiKey);
    const model = request.model || GEMINI_DEFAULT_MODEL;
    const res = await geminiFetch(apiKey, model, false, toGeminiBody(request));
    if (!res.ok) {
      throw classifyGeminiHttpError(res.status, await res.text());
    }

    const data = (await res.json()) as GeminiGenerateContentResponse;
    const content =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim() ?? "";

    if (!content) {
      throw new ProviderError("Gemini returned empty content", "PROVIDER");
    }

    return {
      content,
      model,
      tokensUsed: data.usageMetadata?.totalTokenCount,
      finishReason: data.candidates?.[0]?.finishReason,
    };
  },

  async *stream(apiKey: string, request: GenerateRequest): AsyncIterable<StreamChunk> {
    assertApiKey(apiKey);
    const model = request.model || GEMINI_DEFAULT_MODEL;
    const res = await geminiFetch(apiKey, model, true, toGeminiBody(request));
    if (!res.ok) {
      throw classifyGeminiHttpError(res.status, await res.text());
    }
    if (!res.body) {
      throw new ProviderError("Gemini stream body missing", "PROVIDER");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload) as GeminiGenerateContentResponse;
          const delta =
            json.candidates?.[0]?.content?.parts
              ?.map((p) => p.text ?? "")
              .join("") ?? "";
          if (delta) yield { delta, done: false };
        } catch {
          // ignore malformed SSE
        }
      }
    }

    yield { delta: "", done: true };
  },

  async healthCheck(apiKey: string): Promise<boolean> {
    return this.validateApiKey(apiKey);
  },
};
