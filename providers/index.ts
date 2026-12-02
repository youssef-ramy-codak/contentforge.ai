import { registerProvider } from "@/providers/registry";
import { openaiProvider } from "@/providers/openai";
import { geminiProvider } from "@/providers/gemini";
import { claudeProvider } from "@/providers/claude/client";
import { grokProvider } from "@/providers/grok/client";
import { groqProvider } from "@/providers/groq/client";
import { openrouterProvider } from "@/providers/openrouter/client";
import { deepseekProvider } from "@/providers/deepseek/client";
import { mistralProvider } from "@/providers/mistral/client";
import { togetherProvider } from "@/providers/together/client";

let initialized = false;

export function ensureProvidersRegistered(): void {
  if (initialized) return;
  [
    openaiProvider,
    geminiProvider,
    claudeProvider,
    grokProvider,
    groqProvider,
    openrouterProvider,
    deepseekProvider,
    mistralProvider,
    togetherProvider,
  ].forEach(registerProvider);
  initialized = true;
}

export { getProvider, listRegisteredProviders, registerProvider } from "@/providers/registry";
