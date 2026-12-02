import { z } from "zod";
import { AI_PROVIDERS } from "@/lib/constants";

export const providerIdSchema = z.enum(AI_PROVIDERS);

export const saveProviderSchema = z.object({
  provider: providerIdSchema,
  apiKey: z.string().min(8).max(512),
  defaultModel: z.string().min(1).max(120).optional(),
  isDefault: z.boolean().optional(),
});

export const testProviderSchema = z.object({
  provider: providerIdSchema,
  apiKey: z.string().min(8).max(512).optional(),
  providerRowId: z.string().uuid().optional(),
}).refine((v) => Boolean(v.apiKey || v.providerRowId), {
  message: "Provide apiKey or providerRowId",
});

export const deleteProviderSchema = z.object({
  id: z.string().uuid(),
});
