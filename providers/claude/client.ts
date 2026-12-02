import type {
  AiProvider,
  GenerateRequest,
  GenerateResult,
  ProviderModel,
  StreamChunk,
} from "@/providers/types";
import { ProviderError, assertApiKey } from "@/providers/shared";

const CLAUDE_MODELS: ProviderModel[] = [
  { id: "claude-sonnet-5", label: "Claude Sonnet 5" },
  { id: "claude-opus-5", label: "Claude Opus 5" },
  { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5" },
];

const DEFAULT = "claude-sonnet-5";

export const claudeProvider: AiProvider = {
  id: "anthropic",

  async validateApiKey(apiKey: string): Promise<boolean> {
    assertApiKey(apiKey);
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
    });
    if (res.status === 401 || res.status === 403) return false;
    return res.ok;
  },

  async listModels(_apiKey: string): Promise<ProviderModel[]> {
    return CLAUDE_MODELS;
  },

  async generate(apiKey: string, request: GenerateRequest): Promise<GenerateResult> {
    assertApiKey(apiKey);
    const model = request.model || DEFAULT;
    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          system: request.systemPrompt,
          messages: [{ role: "user", content: request.userPrompt }],
        }),
      });
    } catch {
      throw new ProviderError("Network error contacting Claude", "NETWORK");
    }

    if (!res.ok) {
      const body = await res.text();
      throw new ProviderError(
        `Claude failed (${res.status}): ${body.slice(0, 160)}`,
        res.status === 401 ? "INVALID_KEY" : "PROVIDER",
        res.status,
      );
    }

    const data = (await res.json()) as {
      model?: string;
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
      stop_reason?: string;
    };
    const content =
      data.content
        ?.filter((c) => c.type === "text")
        .map((c) => c.text ?? "")
        .join("")
        .trim() ?? "";
    if (!content) throw new ProviderError("Claude returned empty content", "PROVIDER");

    return {
      content,
      model: data.model || model,
      tokensUsed:
        (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0) ||
        undefined,
      finishReason: data.stop_reason,
    };
  },

  async *stream(apiKey: string, request: GenerateRequest): AsyncIterable<StreamChunk> {
    // Non-streaming fallback for Phase 8
    const result = await this.generate(apiKey, request);
    yield { delta: result.content, done: false };
    yield { delta: "", done: true };
  },

  async healthCheck(apiKey: string): Promise<boolean> {
    return this.validateApiKey(apiKey);
  },
};
