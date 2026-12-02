import { randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { getDecryptedTokens, updateConnectionTokens, markConnectionExpired } from "@/services/publishing";
import { AuthExpiredPublishError, PermanentPublishError, RetryablePublishError, UnknownPublishError } from "./errors";
import { claimJob } from "./claim";
import { shouldSkipUpload, uploadUnlessKnownPublished } from "./idempotency";
import { recordStep, transitionTarget } from "./state";
import { YouTubePublisher } from "./platforms/youtube";
import { ensureConnectorsRegistered, getConnector } from "@/lib/connectors";
import { isPublishingError } from "@/lib/connectors/errors";
import { mediaInputFromUrl } from "@/lib/connectors/media";
import type { PlatformName } from "@/lib/connectors/types";
import type { PublishState, UploadProgress } from "./types";

const BACKOFF_MINUTES = [1, 5, 15];
const YOUTUBE = new YouTubePublisher();

type Target = {
  id: string; post_id: string; connection_id: string; platform: string;
  custom_caption: string | null; status: PublishState; retry_count: number;
  platform_post_id: string | null; attempt_id: string | null; comment_pending: boolean;
  external_comment_id: string | null; unknown_reason: string | null;
  upload_session_encrypted: string | null; upload_offset: number;
  upload_total_bytes: number | null; upload_mime_type: string | null; publish_options: Record<string, unknown> | null;
  thumbnail_status: string; thumbnail_error: string | null;
};
type Post = { id: string; media_url: string | null; media_type: string | null; base_caption: string | null; first_comment_text: string | null };

async function releaseJob(jobId: string, status: "pending" | "done" | "failed", runAt?: Date, attempts?: number) {
  const supabase = createServiceClient();
  const { error } = await supabase.from("publishing_jobs").update({
    status,
    ...(runAt ? { run_at: runAt.toISOString() } : {}),
    ...(attempts !== undefined ? { attempts } : {}),
    locked_at: null,
    lease_expires_at: null,
  }).eq("id", jobId);
  if (error) throw new Error(`Could not release publishing job: ${error.message}`);
}

async function refreshPostStatus(postId: string) {
  const supabase = createServiceClient();
  const { data: targets, error } = await supabase.from("post_platform_targets").select("status").eq("post_id", postId);
  if (error || !targets?.length) return;
  const statuses = targets.map((item) => item.status);
  const status = statuses.every((value) => value === "done")
    ? "published"
    : statuses.some((value) => value === "unknown" || value === "needs_reauth" || value === "uploading" || value === "commenting")
      ? "publishing"
      : statuses.every((value) => value === "failed") ? "failed"
        : statuses.some((value) => value === "failed") ? "partially_failed" : "publishing";
  await supabase.from("publishing_posts").update({ status }).eq("id", postId);
}

async function applyYouTubeThumbnail(input: { targetId: string; videoId: string; thumbnailUrl: string; accessToken: string; job: { id: string; attempts: number; max_attempts: number } }) {
  try {
    await YOUTUBE.setThumbnail({ accessToken: input.accessToken, videoId: input.videoId, thumbnailUrl: input.thumbnailUrl });
    await recordStep({ targetId: input.targetId, state: "published", step: "thumbnail", eventStatus: "succeeded", fields: { thumbnail_status: "succeeded", thumbnail_error: null } });
    return false;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not set the YouTube thumbnail.";
    const attempts = input.job.attempts + 1;
    const retryable = error instanceof RetryablePublishError && attempts < input.job.max_attempts;
    await recordStep({ targetId: input.targetId, state: "published", step: "thumbnail", eventStatus: retryable ? "retrying" : "failed", fields: { thumbnail_status: retryable ? "processing" : "failed", thumbnail_error: message } });
    if (retryable) {
      const minutes = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] ?? 15;
      await releaseJob(input.job.id, "pending", new Date(Date.now() + minutes * 60_000), attempts);
      return true;
    }
    return false;
  }
}

export async function runNextStep(options: { jobId?: string } = {}) {
  const job = await claimJob(options.jobId);
  if (!job) return { claimed: false as const };
  const supabase = createServiceClient();
  const { data: target, error: targetError } = await supabase.from("post_platform_targets").select("*").eq("id", job.post_platform_target_id).single();
  if (targetError || !target) {
    await releaseJob(job.id, "failed");
    return { claimed: true as const, jobId: job.id, result: "failed", error: "Target not found" };
  }
  const row = target as unknown as Target;
  if (row.status === "publishing" && !row.platform_post_id) {
    await transitionTarget({ targetId: row.id, expected: ["publishing"], next: "unknown", fields: { unknown_reason: "The worker stopped during a platform publish request. The platform may have accepted it, so it was not repeated." }, step: "manual_resolution", eventStatus: "unknown" });
    await releaseJob(job.id, "done");
    return { claimed: true as const, jobId: job.id, result: "unknown", error: "Interrupted platform publish needs review" };
  }
  if (row.platform_post_id && !["published", "commenting"].includes(row.status)) {
    await transitionTarget({ targetId: row.id, expected: [row.status], next: "unknown", fields: { unknown_reason: "A video ID exists but the target is not in a publish-complete state; automatic work was stopped." }, step: "idempotency_guard", eventStatus: "blocked" });
    await releaseJob(job.id, "done");
    return { claimed: true as const, jobId: job.id, result: "unknown", error: "Saved video ID requires review" };
  }
  if (row.status === "done" || row.status === "unknown" || row.status === "needs_reauth") {
    await releaseJob(job.id, "done");
    return { claimed: true as const, jobId: job.id, result: row.status };
  }

  const { data: postData, error: postError } = await supabase.from("publishing_posts")
    .select("id, media_url, media_type, base_caption, first_comment_text").eq("id", row.post_id).single();
  if (postError || !postData) {
    await releaseJob(job.id, "failed");
    return { claimed: true as const, jobId: job.id, result: "failed", error: "Post not found" };
  }
  const post = postData as Post;
  const supportedPlatforms = ["youtube", "instagram", "facebook", "threads", "linkedin", "tiktok"];
  if (!supportedPlatforms.includes(row.platform)) {
    await transitionTarget({ targetId: row.id, expected: [row.status], next: "failed", fields: { error_message: `The ${row.platform} publisher is not enabled in the safe worker.` }, step: "preflight", eventStatus: "failed" });
    await releaseJob(job.id, "failed");
    await refreshPostStatus(post.id);
    return { claimed: true as const, jobId: job.id, result: "failed", error: "Publisher not enabled" };
  }
  if (row.platform === "youtube" && (!post.media_url || post.media_url.includes(","))) {
    await transitionTarget({ targetId: row.id, expected: [row.status], next: "failed", fields: { error_message: "YouTube needs one video URL." }, step: "preflight", eventStatus: "failed" });
    await releaseJob(job.id, "failed");
    return { claimed: true as const, jobId: job.id, result: "failed", error: "YouTube needs one video URL" };
  }

  let connection = {
    id: row.connection_id,
    platform: row.platform,
    accountId: "",
    accessToken: "",
    refreshToken: null as string | null,
    expiresAt: null as Date | null,
  };
  let accessToken = "";
  ensureConnectorsRegistered();
  const connector = row.platform === "youtube" ? null : getConnector(row.platform as PlatformName);
  try {
    const tokens = await getDecryptedTokens(row.connection_id);
    connection = {
      ...connection,
      accountId: tokens.accountId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
    };
    accessToken = connection.accessToken;
    if (connection.expiresAt && connection.expiresAt.getTime() < Date.now() + 10 * 60 * 1000) {
      if (!connection.refreshToken) throw new AuthExpiredPublishError(`Reconnect ${row.platform} to continue.`, "NO_REFRESH_TOKEN");
      await recordStep({ targetId: row.id, state: row.status, step: "token_refresh", eventStatus: "started" });
      let refreshed: typeof connection;
      try {
        refreshed = row.platform === "youtube"
          ? await YOUTUBE.refresh(connection)
          : await connector!.refreshToken(connection.refreshToken).then((token) => ({ ...connection, accessToken: token.accessToken, refreshToken: token.refreshToken ?? connection.refreshToken, expiresAt: token.expiresAt ?? null }));
      } catch (error) {
        if (isPublishingError(error) && error.code === "TOKEN_EXPIRED") throw new AuthExpiredPublishError(error.message, "AUTH_EXPIRED");
        throw error;
      }
      accessToken = refreshed.accessToken;
      await updateConnectionTokens({ connectionId: connection.id, accessToken, refreshToken: refreshed.refreshToken ?? undefined, expiresAt: refreshed.expiresAt ?? undefined });
      await recordStep({ targetId: row.id, state: row.status, step: "token_refresh", eventStatus: "succeeded" });
    }

  if (shouldSkipUpload({ status: row.status, externalPostId: row.platform_post_id }) && !row.platform_post_id) {
    await releaseJob(job.id, "failed");
    return { claimed: true as const, jobId: job.id, result: "failed", error: "Upload skipped without a saved external post ID" };
  }

  if (row.platform_post_id) {
      const existingOptions = row.publish_options ?? {};
      if (
        row.platform === "youtube" &&
        (row.thumbnail_status === "pending" || row.thumbnail_status === "processing") &&
        typeof existingOptions.thumbnailUrl === "string"
      ) {
        const retry = await applyYouTubeThumbnail({
          targetId: row.id,
          videoId: row.platform_post_id,
          thumbnailUrl: existingOptions.thumbnailUrl,
          accessToken,
          job,
        });
        if (retry) {
          return { claimed: true as const, jobId: job.id, result: "thumbnail_processing", externalPostId: row.platform_post_id };
        }
      }
      if (row.platform === "tiktok" && row.status === "published") {
        if (!connector?.getPublishStatus) throw new PermanentPublishError("The TikTok connector cannot check post processing status.", "STATUS_NOT_SUPPORTED");
        let publishStatus;
        try {
          publishStatus = await connector.getPublishStatus(accessToken, row.platform_post_id);
        } catch (error) {
          if (isPublishingError(error) && error.code === "TOKEN_EXPIRED") throw new AuthExpiredPublishError(error.message, "AUTH_EXPIRED");
          if (isPublishingError(error) && error.retryable) throw new RetryablePublishError(error.message, error.code);
          throw error;
        }
        if (publishStatus.status === "processing") {
          await recordStep({ targetId: row.id, state: "published", step: "platform_processing", eventStatus: "processing", responseSummary: { platform: "tiktok" } });
          await releaseJob(job.id, "pending", new Date(Date.now() + 15_000));
          return { claimed: true as const, jobId: job.id, result: "processing", externalPostId: row.platform_post_id };
        }
        if (publishStatus.status === "failed") {
          const message = publishStatus.errorMessage || "TikTok could not finish publishing the video.";
          await transitionTarget({ targetId: row.id, expected: ["published"], next: "failed", fields: { error_message: message }, step: "platform_processing", eventStatus: "failed" });
          await releaseJob(job.id, "failed");
          await refreshPostStatus(post.id);
          return { claimed: true as const, jobId: job.id, result: "failed", error: message };
        }
        await transitionTarget({ targetId: row.id, expected: ["published"], next: "done", fields: { platform_post_id: publishStatus.platformPostId ?? row.platform_post_id, platform_post_url: publishStatus.platformPostUrl ?? null, comment_pending: false, error_message: null }, step: "platform_processing", eventStatus: "succeeded", responseSummary: { externalPostId: publishStatus.platformPostId ?? row.platform_post_id } });
        await releaseJob(job.id, "done");
        await refreshPostStatus(post.id);
        return { claimed: true as const, jobId: job.id, result: "done", externalPostId: publishStatus.platformPostId ?? row.platform_post_id, externalPostUrl: publishStatus.platformPostUrl };
      }
      if (row.status === "commenting") {
        throw new UnknownPublishError("The first-comment request outcome is uncertain. It will not be repeated automatically.", "YOUTUBE_COMMENT_UNKNOWN");
      }
      const comment = post.first_comment_text?.trim() || "";
      if (!comment) {
        await transitionTarget({ targetId: row.id, expected: ["published"], next: "done", fields: { comment_pending: false, error_message: null }, step: "complete", eventStatus: "succeeded" });
        await releaseJob(job.id, "done");
        await refreshPostStatus(post.id);
        return { claimed: true as const, jobId: job.id, result: "done", externalPostId: row.platform_post_id };
      }
      await transitionTarget({ targetId: row.id, expected: ["published"], next: "commenting", fields: { comment_pending: true }, step: "first_comment", eventStatus: "started", requestSummary: { length: comment.length } });
      row.status = "commenting";
      let result: { externalCommentId: string };
      if (row.platform === "youtube") {
        result = await YOUTUBE.comment({ accessToken, externalPostId: row.platform_post_id, text: comment });
      } else if (connector?.comment) {
        try {
          result = await connector.comment({ accessToken, accountId: connection.accountId, externalPostId: row.platform_post_id, text: comment });
        } catch (error) {
          if (!isPublishingError(error) || error.retryable) {
            throw new UnknownPublishError("The platform may have accepted the first comment. It will not be sent again automatically.", "COMMENT_RESULT_UNKNOWN");
          }
          if (error.code === "TOKEN_EXPIRED") throw new AuthExpiredPublishError(error.message, "AUTH_EXPIRED");
          throw new PermanentPublishError(error.message, error.code);
        }
      } else {
        throw new PermanentPublishError(`The ${row.platform} connector cannot add first comments.`, "COMMENT_NOT_SUPPORTED");
      }
      await transitionTarget({ targetId: row.id, expected: ["commenting"], next: "done", fields: { external_comment_id: result.externalCommentId, comment_pending: false, error_message: null }, step: "first_comment", eventStatus: "succeeded", responseSummary: { commentId: result.externalCommentId } });
      await releaseJob(job.id, "done");
      await refreshPostStatus(post.id);
      return { claimed: true as const, jobId: job.id, result: "done", externalPostId: row.platform_post_id, externalCommentId: result.externalCommentId };
    }

  if (row.platform !== "youtube") {
    const rawOptions = row.publish_options ?? {};
    const caption = row.custom_caption ?? post.base_caption ?? "";
    const mediaUrls = post.media_url?.split(",").map((url) => url.trim()).filter(Boolean) ?? [];
    const media = await Promise.all(mediaUrls.map((url) => mediaInputFromUrl(url)));
    const thumbnailUrl = typeof rawOptions.thumbnailUrl === "string" ? rawOptions.thumbnailUrl : undefined;
    const thumbnail = thumbnailUrl ? await mediaInputFromUrl(thumbnailUrl) : undefined;
    const mediaValidation = getConnector(row.platform as PlatformName)!.validateMedia(media);
    if (!mediaValidation.valid) {
      throw new PermanentPublishError(mediaValidation.errors.join(" "), "MEDIA_NOT_SUPPORTED");
    }
    if (row.status === "pending" || row.status === "queued") {
      await transitionTarget({ targetId: row.id, expected: [row.status], next: "claimed", fields: { attempt_id: randomUUID() }, step: "claim", eventStatus: "succeeded" });
      row.status = "claimed";
    }
    if (row.status !== "claimed") throw new PermanentPublishError(`Unsupported ${row.platform} target state: ${row.status}`, "INVALID_TARGET_STATE");
    await transitionTarget({ targetId: row.id, expected: ["claimed"], next: "publishing", step: "publish", eventStatus: "started", requestSummary: { mediaCount: media.length } });
    row.status = "publishing";
    let outcome;
    try {
      outcome = await connector!.publish({ accessToken, accountId: connection.accountId, caption, media, thumbnail, options: rawOptions as never });
    } catch (error) {
      if (isPublishingError(error) && error.code === "TOKEN_EXPIRED") throw new AuthExpiredPublishError(error.message, "AUTH_EXPIRED");
      if (isPublishingError(error) && !error.retryable) throw new PermanentPublishError(error.message, error.code);
      throw new UnknownPublishError("The platform's publish result is uncertain. Check the account before allowing a retry.", "SOCIAL_PUBLISH_UNKNOWN");
    }
    // TikTok's Content Posting API has no supported first-comment endpoint.
    const comment = row.platform === "tiktok" ? "" : post.first_comment_text?.trim() || "";
    try {
      await transitionTarget({
        targetId: row.id,
        expected: ["publishing"],
        next: "published",
        fields: { platform_post_id: outcome.platformPostId, platform_post_url: outcome.platformPostUrl ?? null, published_at: outcome.publishedAt.toISOString(), comment_pending: Boolean(comment), error_message: null, ...(thumbnail ? { thumbnail_status: "succeeded", thumbnail_error: null } : {}) },
        step: "publish",
        eventStatus: "succeeded",
        responseSummary: { externalPostId: outcome.platformPostId },
      });
    } catch {
      throw new UnknownPublishError("The platform accepted the post but its ID could not be saved. Review it before retrying.", "SOCIAL_RESULT_PERSISTENCE");
    }
    if (comment) {
      await releaseJob(job.id, "pending", new Date(Date.now() + 1000));
      return { claimed: true as const, jobId: job.id, result: "post_published", externalPostId: outcome.platformPostId };
    }
    if (row.platform === "tiktok" && outcome.processing) {
      await releaseJob(job.id, "pending", new Date(Date.now() + 15_000));
      return { claimed: true as const, jobId: job.id, result: "processing", externalPostId: outcome.platformPostId };
    }
    await transitionTarget({ targetId: row.id, expected: ["published"], next: "done", step: "complete", eventStatus: "succeeded" });
    await releaseJob(job.id, "done");
    await refreshPostStatus(post.id);
    return { claimed: true as const, jobId: job.id, result: "done", externalPostId: outcome.platformPostId };
  }

    if (row.status === "pending" || row.status === "queued") {
      await transitionTarget({ targetId: row.id, expected: [row.status], next: "claimed", fields: { attempt_id: randomUUID() }, step: "claim", eventStatus: "succeeded" });
      row.status = "claimed";
    }
    const progress: UploadProgress | null = row.upload_session_encrypted && row.upload_total_bytes && row.upload_mime_type
      ? {
          sessionUrl: YouTubePublisher.decryptSession(row.upload_session_encrypted),
          totalBytes: row.upload_total_bytes,
          mimeType: row.upload_mime_type,
          nextOffset: row.upload_offset,
        }
      : null;
    if (row.status === "claimed") {
      await transitionTarget({ targetId: row.id, expected: ["claimed"], next: "uploading", step: "upload_video", eventStatus: "started" });
      row.status = "uploading";
    } else if (row.status === "uploading") {
      await recordStep({ targetId: row.id, state: "uploading", step: "upload_video", eventStatus: "resuming", requestSummary: { offset: row.upload_offset } });
    } else {
      throw new PermanentPublishError(`Unsupported YouTube target state: ${row.status}`, "INVALID_TARGET_STATE");
    }

    const rawOptions = row.publish_options ?? {};
    const mediaValidation = getConnector("youtube")!.validateMedia([
      await mediaInputFromUrl(post.media_url!),
    ]);
    if (!mediaValidation.valid) {
      throw new PermanentPublishError(mediaValidation.errors.join(" "), "MEDIA_NOT_SUPPORTED");
    }
    const privacy = rawOptions.privacy === "public" || rawOptions.privacy === "unlisted" || rawOptions.privacy === "private" ? rawOptions.privacy : "private";
    if (privacy === "public" && process.env.YOUTUBE_PUBLIC_POSTS_CONFIRMED !== "true") {
      throw new PermanentPublishError("Public YouTube publishing is locked until the owner confirms it.", "PUBLIC_PUBLISH_CONFIRMATION_REQUIRED");
    }
    await recordStep({ targetId: row.id, state: "uploading", step: progress ? "upload_chunk" : "upload_session", eventStatus: "started", requestSummary: progress ? { offset: row.upload_offset } : {} });
    const outcome = await uploadUnlessKnownPublished(
      { status: row.status, externalPostId: row.platform_post_id },
      () => YOUTUBE.publish({
        accessToken,
        mediaUrl: post.media_url!,
        caption: row.custom_caption ?? post.base_caption ?? "",
        title: typeof rawOptions.title === "string" ? rawOptions.title : undefined,
        privacy,
      }, progress),
    );
    if (!outcome) throw new UnknownPublishError("Upload skipped because a post may already exist.", "UPLOAD_SKIPPED");
    if (outcome.kind === "progress") {
      await recordStep({
        targetId: row.id,
        state: "uploading",
        step: "upload_checkpoint",
        eventStatus: "saved",
        fields: {
          upload_session_encrypted: YouTubePublisher.encryptSession(outcome.progress.sessionUrl),
          upload_offset: outcome.progress.nextOffset,
          upload_total_bytes: outcome.progress.totalBytes,
          upload_mime_type: outcome.progress.mimeType,
        },
        responseSummary: { offset: outcome.progress.nextOffset, totalBytes: outcome.progress.totalBytes },
      });
      await releaseJob(job.id, "pending", new Date(Date.now() + 60_000));
      return { claimed: true as const, jobId: job.id, result: "uploading", offset: outcome.progress.nextOffset, totalBytes: outcome.progress.totalBytes };
    }
    const comment = post.first_comment_text?.trim() || "";
    try {
      await transitionTarget({
        targetId: row.id,
        expected: ["uploading"],
        next: "published",
        fields: { platform_post_id: outcome.externalPostId, platform_post_url: outcome.externalPostUrl, published_at: new Date().toISOString(), comment_pending: Boolean(comment), error_message: null, upload_session_encrypted: null, upload_offset: 0, upload_total_bytes: null, upload_mime_type: null },
        step: "upload_video",
        eventStatus: "succeeded",
        responseSummary: { externalPostId: outcome.externalPostId },
      });
    } catch {
      // YouTube has already created the video. Keep the target resumable so
      // the next run checks Google's session for the original video ID.
      throw new RetryablePublishError("YouTube accepted the video, but its result could not be saved. The next run will check the existing upload session.", "PUBLISH_RESULT_PERSISTENCE");
    }
    if (typeof rawOptions.thumbnailUrl === "string") {
      await releaseJob(job.id, "pending", new Date(Date.now() + 15_000));
      await refreshPostStatus(post.id);
      return { claimed: true as const, jobId: job.id, result: "thumbnail_queued", externalPostId: outcome.externalPostId };
    }
    if (comment) {
      await releaseJob(job.id, "pending", new Date(Date.now() + 1000));
      return { claimed: true as const, jobId: job.id, result: "video_published", externalPostId: outcome.externalPostId, externalPostUrl: outcome.externalPostUrl };
    }
    await transitionTarget({ targetId: row.id, expected: ["published"], next: "done", step: "complete", eventStatus: "succeeded" });
    await releaseJob(job.id, "done");
    await refreshPostStatus(post.id);
    return { claimed: true as const, jobId: job.id, result: "done", externalPostId: outcome.externalPostId, externalPostUrl: outcome.externalPostUrl };
  } catch (error) {
    const currentStatus = row.status;
    if (error instanceof UnknownPublishError) {
      await transitionTarget({ targetId: row.id, expected: [currentStatus], next: "unknown", fields: { unknown_reason: error.message, error_message: error.message }, step: "manual_resolution", eventStatus: "unknown" });
      await releaseJob(job.id, "done");
      await refreshPostStatus(post.id);
      return { claimed: true as const, jobId: job.id, result: "unknown", error: error.message };
    }
    if (error instanceof AuthExpiredPublishError) {
      await markConnectionExpired(row.connection_id, error.message);
      await transitionTarget({ targetId: row.id, expected: [currentStatus], next: "needs_reauth", fields: { error_message: error.message }, step: "authorization", eventStatus: "needs_reauth" });
      await releaseJob(job.id, "done");
      await refreshPostStatus(post.id);
      return { claimed: true as const, jobId: job.id, result: "needs_reauth", error: error.message };
    }
    if (currentStatus === "commenting") {
      const attempts = job.attempts + 1;
      const delay = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] ?? 15;
      await transitionTarget({ targetId: row.id, expected: ["commenting"], next: "published", fields: { comment_pending: true, error_message: error instanceof Error ? error.message : "The first comment failed." }, step: "first_comment", eventStatus: "failed" });
      await releaseJob(job.id, attempts < job.max_attempts ? "pending" : "failed", attempts < job.max_attempts ? new Date(Date.now() + delay * 60_000) : undefined, attempts);
      await refreshPostStatus(post.id);
      return { claimed: true as const, jobId: job.id, result: attempts < job.max_attempts ? "comment_retrying" : "comment_failed", error: error instanceof Error ? error.message : "The first comment failed." };
    }
    if (error instanceof RetryablePublishError) {
      const attempts = job.attempts + 1;
      const canRetry = attempts < job.max_attempts;
      const delay = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] ?? 15;
      await recordStep({ targetId: row.id, state: currentStatus, step: "retry", eventStatus: canRetry ? "scheduled" : "exhausted", fields: { retry_count: attempts, error_message: error.message } });
      await releaseJob(job.id, canRetry ? "pending" : "failed", canRetry ? new Date(Date.now() + delay * 60_000) : undefined, attempts);
      if (!canRetry) {
        await transitionTarget({ targetId: row.id, expected: [currentStatus], next: "failed", fields: { error_message: error.message }, step: "retry", eventStatus: "exhausted" });
        await refreshPostStatus(post.id);
      }
      return { claimed: true as const, jobId: job.id, result: canRetry ? "retrying" : "failed", error: error.message };
    }
    const message = error instanceof Error ? error.message : "Publishing failed.";
    await transitionTarget({ targetId: row.id, expected: [currentStatus], next: "failed", fields: { error_message: message }, step: "publish", eventStatus: "failed" });
    await releaseJob(job.id, "failed");
    await refreshPostStatus(post.id);
    return { claimed: true as const, jobId: job.id, result: "failed", error: message };
  }
}
