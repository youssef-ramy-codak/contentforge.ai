import { describe, expect, it } from "vitest";
import { ensureProvidersRegistered, getProvider, listRegisteredProviders } from "@/providers";
import { toOpenAiMessages } from "@/providers/openai/mapper";
import { toGeminiBody } from "@/providers/gemini/mapper";

describe("provider registry", () => {
  it("registers all nine providers", () => {
    ensureProvidersRegistered();
    const ids = listRegisteredProviders().map((p) => p.id).sort();
    expect(ids).toEqual([
      "anthropic",
      "deepseek",
      "google-gemini",
      "grok",
      "groq",
      "mistral",
      "openai",
      "openrouter",
      "together",
    ]);
  });
});

describe("provider mappers", () => {
  it("maps OpenAI messages without leaking raw settings", () => {
    const messages = toOpenAiMessages({
      model: "gpt-4o-mini",
      systemPrompt: "You are a writer",
      userPrompt: "Write a post",
    });
    expect(messages).toEqual([
      { role: "system", content: "You are a writer" },
      { role: "user", content: "Write a post" },
    ]);
  });

  it("maps Gemini body with system instruction", () => {
    const body = toGeminiBody({
      model: "gemini-2.0-flash",
      systemPrompt: "System",
      userPrompt: "User",
    });
    expect(body.systemInstruction.parts[0]?.text).toBe("System");
    expect(body.contents[0]?.parts[0]?.text).toBe("User");
  });
});
