import type { ProviderModel } from "@/providers/types";

export const OPENAI_MODELS: ProviderModel[] = [
  { id: "gpt-4o-mini", label: "GPT-4o mini", contextWindow: 128000 },
  { id: "gpt-4o", label: "GPT-4o", contextWindow: 128000 },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini", contextWindow: 1047576 },
  { id: "o4-mini", label: "o4-mini", contextWindow: 200000 },
];

export const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";
