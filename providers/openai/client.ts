import type {
  AiProvider,
  GenerateRequest,
  GenerateResult,
  ProviderModel,
  StreamChunk,
} from "@/providers/types";
import { ProviderError, assertApiKey } from "@/providers/shared";
import { OPENAI_DEFAULT_MODEL, OPENAI_MODELS } from "@/providers/openai/models";
import { toOpenAiMessages } from "@/providers/openai/mapper";
import { validateOpenAiKey } from "@/providers/openai/validation";
import { classifyOpenAiHttpError } from "@/providers/openai/errors";
import type { OpenAiChatCompletionResponse } from "@/providers/openai/types";

async function openAiFetch(apiKey: string, path: string, init?: RequestInit) {
  try {
    return await fetch(`https://api.openai.com/v1${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ProviderError("Network error contacting OpenAI", "NETWORK");
  }
}

export const openaiProvider: AiProvider = {
  id: "openai",

  async validateApiKey(apiKey: string): Promise<boolean> {
    return validateOpenAiKey(apiKey);
  },

  async listModels(apiKey: string): Promise<ProviderModel[]> {
    assertApiKey(apiKey);
    try {
      const res = await openAiFetch(apiKey, "/models");
      if (!res.ok) return OPENAI_MODELS;
      const data = (await res.json()) as { data?: Array<{ id?: string }> };
      const ids = (data.data ?? [])
        .map((m) => m.id?.trim())
        .filter((id): id is string => Boolean(id))
        .filter(
          (id) =>
            id.startsWith("gpt-") ||
            id.startsWith("o1") ||
            id.startsWith("o3") ||
            id.startsWith("o4"),
        );
      if (ids.length === 0) return OPENAI_MODELS;
      const preferred = new Set(OPENAI_MODELS.map((m) => m.id));
      return ids
        .map((id) => ({
          id,
          label: OPENAI_MODELS.find((m) => m.id === id)?.label ?? id,
        }))
        .sort((a, b) => {
          const ap = preferred.has(a.id) ? 0 : 1;
          const bp = preferred.has(b.id) ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return a.id.localeCompare(b.id);
        });
    } catch {
      return OPENAI_MODELS;
    }
  },

  async generate(apiKey: string, request: GenerateRequest): Promise<GenerateResult> {
    assertApiKey(apiKey);
    const model = request.model || OPENAI_DEFAULT_MODEL;
    const res = await openAiFetch(apiKey, "/chat/completions", {
      method: "POST",
      body: JSON.stringify({
        model,
        messages: toOpenAiMessages(request),
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      throw classifyOpenAiHttpError(res.status, await res.text());
    }

    const data = (await res.json()) as OpenAiChatCompletionResponse;
    const content = data.choices[0]?.message?.content?.trim() ?? "";
    if (!content) {
      throw new ProviderError("OpenAI returned empty content", "PROVIDER");
    }

    return {
      content,
      model: data.model || model,
      tokensUsed: data.usage?.total_tokens,
      finishReason: data.choices[0]?.finish_reason ?? undefined,
    };
  },

  async *stream(apiKey: string, request: GenerateRequest): AsyncIterable<StreamChunk> {
    assertApiKey(apiKey);
    const model = request.model || OPENAI_DEFAULT_MODEL;
    const res = await openAiFetch(apiKey, "/chat/completions", {
      method: "POST",
      body: JSON.stringify({
        model,
        messages: toOpenAiMessages(request),
        temperature: 0.7,
        stream: true,
      }),
    });

    if (!res.ok) {
      throw classifyOpenAiHttpError(res.status, await res.text());
    }
    if (!res.body) {
      throw new ProviderError("OpenAI stream body missing", "PROVIDER");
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
        if (payload === "[DONE]") {
          yield { delta: "", done: true };
          return;
        }
        try {
          const json = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = json.choices?.[0]?.delta?.content ?? "";
          if (delta) yield { delta, done: false };
        } catch {
          // ignore malformed SSE chunks
        }
      }
    }

    yield { delta: "", done: true };
  },

  async healthCheck(apiKey: string): Promise<boolean> {
    return this.validateApiKey(apiKey);
  },
};
