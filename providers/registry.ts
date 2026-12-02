import type { AiProvider } from "@/providers/types";

/**
 * Provider registry — Open/Closed.
 * New providers register here without touching callers.
 */
const registry = new Map<string, AiProvider>();

export function registerProvider(provider: AiProvider): void {
  registry.set(provider.id, provider);
}

export function getProvider(id: string): AiProvider | undefined {
  return registry.get(id);
}

export function listRegisteredProviders(): AiProvider[] {
  return Array.from(registry.values());
}
