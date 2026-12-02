import type { PublishState } from "./types";

export function shouldSkipUpload(input: {
  status: PublishState;
  externalPostId: string | null;
}): boolean {
  return Boolean(input.externalPostId) || ["published", "commenting", "done", "unknown", "needs_reauth"].includes(input.status);
}

export async function uploadUnlessKnownPublished<T>(
  target: { status: PublishState; externalPostId: string | null },
  upload: () => Promise<T>,
): Promise<T | null> {
  if (shouldSkipUpload(target)) return null;
  return upload();
}

export function resolveUnknownAction(action: unknown): action is "mark_published" | "allow_retry" | "mark_comment_done" | "retry_comment" {
  return action === "mark_published" || action === "allow_retry" || action === "mark_comment_done" || action === "retry_comment";
}
