import type { ProviderModel } from "@/providers/types";

export const GEMINI_MODELS: ProviderModel[] = [
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", contextWindow: 1048576 },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", contextWindow: 1048576 },
  { id: "gemini-1.5-pro", label: "Gemini 1.5 Pro", contextWindow: 2097152 },
];

export const GEMINI_DEFAULT_MODEL = "gemini-2.0-flash";
