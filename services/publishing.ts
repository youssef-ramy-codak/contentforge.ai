import { createServiceClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/security/encryption";
import type { PlatformName, MediaType } from "@/lib/connectors/types";

export async function savePlatformConnection(params: {
  userId: string;
  platform: PlatformName;
  platformAccountId: string;
  platformAccountName: string | null;
  platformAccountAvatarUrl: string | null;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  scopes?: string[];
}) {
  const supabase = createServiceClient();
  const encrypted = encryptSecret(params.accessToken);
  let refreshEncrypted = params.refreshToken ? encryptSecret(params.refreshToken) : null;

  // Google/Meta/TikTok only return a refresh_token on the FIRST authorization
  // for a given client+account. On re-connect the response omits it, so keep
  // the previously stored refresh token instead of silently wiping it.
  if (!refreshEncrypted) {
    const { data: existing } = await supabase
      .from("platform_connections")
      .select("refresh_token_encrypted")
      .eq("user_id", params.userId)
      .eq("platform", params.platform)
      .eq("platform_account_id", params.platformAccountId)
      .maybeSingle();
    if (existing?.refresh_token_encrypted) {
      refreshEncrypted = existing.refresh_token_encrypted;
    }
  }

  const { data, error } = await supabase
    .from("platform_connections")
    .upsert({
      user_id: params.userId,
      platform: params.platform,
      platform_account_id: params.platformAccountId,
      platform_account_name: params.platformAccountName,
      platform_account_avatar_url: params.platformAccountAvatarUrl,
      access_token_encrypted: encrypted,
      refresh_token_encrypted: refreshEncrypted,
      token_expires_at: params.expiresAt?.toISOString() ?? null,
      scopes: params.scopes ?? null,
      status: "active",
    }, { onConflict: "user_id,platform,platform_account_id", ignoreDuplicates: false })
    .select()
    .single();
  
  if (error) throw new Error("Failed to save platform connection: " + error.message);
  return data;
}

export async function getDecryptedTokens(connectionId: string) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("platform_connections")
    .select("platform_account_id, access_token_encrypted, refresh_token_encrypted, token_expires_at")
    .eq("id", connectionId)
    .single();
  
  if (error || !data) throw new Error("Connection not found");
  
  return {
    accountId: data.platform_account_id,
    accessToken: decryptSecret(data.access_token_encrypted),
    refreshToken: data.refresh_token_encrypted ? decryptSecret(data.refresh_token_encrypted) : null,
    expiresAt: data.token_expires_at ? new Date(data.token_expires_at) : null,
  };
}

export async function createPublishingPost(params: {
  userId: string;
  mediaUrl?: string;
  mediaType?: MediaType;
  baseCaption?: string;
  scheduledAt?: string;
}) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("publishing_posts")
    .insert({
      user_id: params.userId,
      media_url: params.mediaUrl ?? null,
      media_type: params.mediaType ?? null,
      base_caption: params.baseCaption ?? null,
      status: params.scheduledAt ? "scheduled" : "publishing",
      scheduled_at: params.scheduledAt ?? null,
    })
    .select()
    .single();
  
  if (error) throw new Error("Failed to create post: " + error.message);
  return data;
}

export async function createPlatformTarget(params: {
  postId: string;
  connectionId: string;
  platform: string;
  customCaption?: string;
}) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("post_platform_targets")
    .insert({
      post_id: params.postId,
      connection_id: params.connectionId,
      platform: params.platform,
      custom_caption: params.customCaption ?? null,
    })
    .select()
    .single();
  
  if (error) throw new Error("Failed to create platform target: " + error.message);
  return data;
}

export async function createPublishingJob(targetId: string, runAt?: string) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("publishing_jobs")
    .insert({
      post_platform_target_id: targetId,
      run_at: runAt ?? new Date().toISOString(),
    })
    .select()
    .single();
  
  if (error) throw new Error("Failed to create publishing job: " + error.message);
  return data;
}

// ---------------------------------------------------------------------------
// Job processor helpers (used by /api/publishing/process-jobs)
// ---------------------------------------------------------------------------

export async function updateConnectionTokens(params: {
  connectionId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
}) {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("platform_connections")
    .update({
      access_token_encrypted: encryptSecret(params.accessToken),
      refresh_token_encrypted: params.refreshToken
        ? encryptSecret(params.refreshToken)
        : undefined,
      token_expires_at: params.expiresAt?.toISOString() ?? null,
      status: "active",
      last_error: null,
    })
    .eq("id", params.connectionId);
  if (error) throw new Error("Failed to update connection tokens: " + error.message);
}

export async function markConnectionExpired(connectionId: string, reason: string) {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("platform_connections")
    .update({ status: "expired", last_error: reason })
    .eq("id", connectionId);
  if (error) throw new Error("Failed to mark connection expired: " + error.message);
}

export async function updateTargetStatus(targetId: string, fields: Record<string, unknown>) {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("post_platform_targets")
    .update(fields)
    .eq("id", targetId);
  if (error) throw new Error("Failed to update platform target: " + error.message);
}

export async function updateJobStatus(jobId: string, fields: Record<string, unknown>) {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("publishing_jobs")
    .update(fields)
    .eq("id", jobId);
  if (error) throw new Error("Failed to update publishing job: " + error.message);
}

export async function refreshPostAggregateStatus(postId: string) {
  const supabase = createServiceClient();
  const { data: targets, error } = await supabase
    .from("post_platform_targets")
    .select("status")
    .eq("post_id", postId);
  if (error || !targets || targets.length === 0) return;

  const statuses = targets.map((t) => t.status);
  let status = "publishing";
  if (statuses.every((s) => s === "published")) status = "published";
  else if (statuses.every((s) => s === "failed")) status = "failed";
  else if (statuses.some((s) => s === "failed")) status = "partially_failed";

  const { error: postError } = await supabase
    .from("publishing_posts")
    .update({ status })
    .eq("id", postId);
  if (postError) throw new Error("Failed to update post status: " + postError.message);
}
