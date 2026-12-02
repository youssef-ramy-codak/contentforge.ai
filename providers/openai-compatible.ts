import type {
  AiProvider,
  GenerateRequest,
  GenerateResult,
  ProviderModel,
  StreamChunk,
} from "@/providers/types";
import { ProviderError, assertApiKey } from "@/providers/shared";

type OpenAiCompatibleConfig = {
  id: string;
  baseUrl: string;
  defaultModel: string;
  models: ProviderModel[];
  authHeader?: (apiKey: string) => Record<string, string>;
};

export function createOpenAiCompatibleProvider(
  config: OpenAiCompatibleConfig,
): AiProvider {
  async function apiFetch(apiKey: string, path: string, init?: RequestInit) {
    try {
      const fetchOptions = {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(config.authHeader
            ? config.authHeader(apiKey)
            : { Authorization: `Bearer ${apiKey}` }),
          ...(init?.headers ?? {}),
        },
      };
      return await fetch(`${config.baseUrl}${path}`, fetchOptions);
    } catch {
      throw new ProviderError(`Network error contacting ${config.id}`, "NETWORK");
    }
  }

  return {
    id: config.id,

    async validateApiKey(apiKey: string): Promise<boolean> {
      assertApiKey(apiKey);
      const res = await apiFetch(apiKey, "/models");
      if (res.status === 401 || res.status === 403) return false;
      return res.ok;
    },

    async listModels(apiKey: string): Promise<ProviderModel[]> {
      assertApiKey(apiKey);
      try {
        const res = await apiFetch(apiKey, "/models");
        if (!res.ok) return config.models;
        const data = (await res.json()) as {
          data?: Array<{
            id?: string;
            name?: string;
            context_length?: number;
            context_window?: number;
          }>;
        };
        const rows: ProviderModel[] = [];
        for (const m of data.data ?? []) {
          const id = m.id?.trim();
          if (!id) continue;
          const contextWindow = m.context_length ?? m.context_window;
          const row: ProviderModel = {
            id,
            label: m.name?.trim() || id,
          };
          if (typeof contextWindow === "number") {
            row.contextWindow = contextWindow;
          }
          rows.push(row);
        }

        if (rows.length === 0) return config.models;

        const preferred = new Set(config.models.map((m) => m.id));
        rows.sort((a, b) => {
          const ap = preferred.has(a.id) ? 0 : 1;
          const bp = preferred.has(b.id) ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return a.id.localeCompare(b.id);
        });
        return rows;
      } catch {
        return config.models;
      }
    },

    async generate(apiKey: string, request: GenerateRequest): Promise<GenerateResult> {
      assertApiKey(apiKey);
      const model = request.model || config.defaultModel;
      const res = await apiFetch(apiKey, "/chat/completions", {
        method: "POST",
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
          temperature: 0.7,
          max_tokens: request.maxTokens ?? 1400,
        }),
      });
      if (!res.ok) {
        let errorMsg = await res.text();
        try {
          const parsed = JSON.parse(errorMsg);
          if (parsed.error?.message) {
            errorMsg = parsed.error.message;
          } else if (Array.isArray(parsed.error) && parsed.error[0]?.message) {
            errorMsg = parsed.error[0].message;
          }
        } catch {
          // ignore
        }
        
        const code =
          res.status === 401 || res.status === 403
            ? "INVALID_KEY"
            : res.status === 429
              ? "RATE_LIMIT"
              : res.status === 402
                ? "INSUFFICIENT_FUNDS"
                : "PROVIDER";
        throw new ProviderError(
          `${config.id} failed (${res.status}): ${errorMsg}`,
          code,
          res.status,
        );
      }
      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
        usage?: { total_tokens?: number };
      };
      const content = data.choices?.[0]?.message?.content?.trim() ?? "";
      if (!content) throw new ProviderError(`${config.id} returned empty content`, "PROVIDER");
      return {
        content,
        model: data.model || model,
        tokensUsed: data.usage?.total_tokens,
        finishReason: data.choices?.[0]?.finish_reason,
      };
    },

    async *stream(apiKey: string, request: GenerateRequest): AsyncIterable<StreamChunk> {
      assertApiKey(apiKey);
      const model = request.model || config.defaultModel;
      const res = await apiFetch(apiKey, "/chat/completions", {
        method: "POST",
        body: JSON.stringify({
          model,
          stream: true,
          messages: [
            { role: "system", content: request.systemPrompt },
            { role: "user", content: request.userPrompt },
          ],
          max_tokens: request.maxTokens ?? 1400,
        }),
      });
      if (!res.ok || !res.body) {
        throw new ProviderError(`${config.id} stream failed`, "PROVIDER", res.status);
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
            // ignore
          }
        }
      }
      yield { delta: "", done: true };
    },

    async healthCheck(apiKey: string): Promise<boolean> {
      return this.validateApiKey(apiKey);
    },
  };
}
