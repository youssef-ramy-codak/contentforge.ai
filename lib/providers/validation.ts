import type { AiProvider } from "@/providers/types";

// In-memory cache: apiKey -> { timestamp, validModels }
// Cleared on server restart, simple and effective for our scale
const modelCache = new Map<string, { timestamp: number; validModels: Set<string> }>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Validates if the requested model exists for the given API key.
 * Caches the models list in memory for 10 minutes per key to avoid slowing down generation.
 */
export async function validateModel(
  provider: AiProvider,
  apiKey: string,
  modelId: string
): Promise<void> {
  // If the modelId is somehow empty, the provider will likely fallback to default, let it pass
  if (!modelId) return;

  const now = Date.now();
  let validModels: Set<string>;

  const cached = modelCache.get(apiKey);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    validModels = cached.validModels;
  } else {
    // Cache miss or expired, fetch from provider
    const modelsList = await provider.listModels(apiKey);
    validModels = new Set(modelsList.map((m) => m.id));
    
    // Save to cache
    modelCache.set(apiKey, {
      timestamp: now,
      validModels,
    });
  }

  if (!validModels.has(modelId)) {
    throw new Error(`النموذج المحدد (${modelId}) غير متاح أو غير صالح لهذا المزود.`);
  }
}
