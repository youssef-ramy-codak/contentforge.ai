import type { GenerateRequest } from "@/providers/types";

export function toGeminiBody(request: GenerateRequest) {
  return {
    systemInstruction: {
      parts: [{ text: request.systemPrompt }],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: request.userPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.7,
    },
  };
}

export function mapGeminiError(status: number, body: string): string {
  if (status === 400 && /API key/i.test(body)) return "Gemini API key is invalid";
  if (status === 403) return "Gemini API key is invalid or blocked";
  if (status === 429) return "Gemini rate limit exceeded";
  if (status >= 500) return "Gemini service error";
  return `Gemini request failed (${status}): ${body.slice(0, 200)}`;
}
