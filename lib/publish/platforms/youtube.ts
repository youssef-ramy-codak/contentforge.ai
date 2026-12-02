import { encryptSecret, decryptSecret } from "@/lib/security/encryption";
import {
  AuthExpiredPublishError,
  PermanentPublishError,
  RetryablePublishError,
  UnknownPublishError,
} from "../errors";
import type { CommentResult, Connection, Publisher, PublishContext, UploadProgress, UploadStepResult } from "../types";

// Endpoint, scope, quota, and resumable-upload details are recorded in
// docs/publishing/youtube.md (official Google docs, read 2026-12-02).
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos";
const API_URL = "https://www.googleapis.com/youtube/v3";
const CHUNK_BYTES = 8 * 1024 * 1024; // 32 x 256 KiB; Google resumable chunk granularity.
const MAX_VIDEO_BYTES = 256 * 1024 * 1024 * 1024;

type ApiErrorBody = { error?: { message?: string; errors?: Array<{ reason?: string }> } };

async function parseJson<T>(response: Response): Promise<T | null> {
  return response.json().catch(() => null) as Promise<T | null>;
}

async function throwApiError(response: Response): Promise<never> {
  const body = await parseJson<ApiErrorBody>(response);
  const reason = body?.error?.errors?.[0]?.reason;
  if (response.status === 401 || reason === "authError" || reason === "invalidCredentials") {
    throw new AuthExpiredPublishError("YouTube authorization expired. Reconnect the channel.", "AUTH_EXPIRED");
  }
  if (response.status === 429 || response.status >= 500 || reason === "rateLimitExceeded" || reason === "backendError") {
    throw new RetryablePublishError("YouTube is temporarily unavailable. The upload will resume safely.", "YOUTUBE_RETRYABLE");
  }
  throw new PermanentPublishError(body?.error?.message ?? `YouTube rejected the request (${response.status}).`, "YOUTUBE_REJECTED");
}

function safeMediaUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value); } catch { throw new PermanentPublishError("The video URL is invalid.", "MEDIA_URL_INVALID"); }
  if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || url.hostname.endsWith(".local")) {
    throw new PermanentPublishError("The video must use a public HTTPS download URL.", "MEDIA_URL_UNSAFE");
  }
  if (url.hostname === "127.0.0.1" || url.hostname === "::1" || /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)) {
    throw new PermanentPublishError("Private network video URLs are not allowed.", "MEDIA_URL_UNSAFE");
  }
  return url;
}

async function inspectMedia(mediaUrl: string) {
  safeMediaUrl(mediaUrl);
  let response: Response;
  try {
    response = await fetch(mediaUrl, { method: "HEAD", redirect: "manual", cache: "no-store" });
  } catch {
    throw new RetryablePublishError("Could not reach the video source.", "MEDIA_SOURCE_UNAVAILABLE");
  }
  if (!response.ok || response.status >= 300) {
    throw new PermanentPublishError(`Video source returned HTTP ${response.status}.`, "MEDIA_SOURCE_INVALID");
  }
  const totalBytes = Number(response.headers.get("content-length"));
  const mimeType = response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
  if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0 || totalBytes > MAX_VIDEO_BYTES) {
    throw new PermanentPublishError("The video needs a known size and must be no larger than 256 GiB.", "MEDIA_SIZE_INVALID");
  }
  if (!mimeType.startsWith("video/")) {
    throw new PermanentPublishError("YouTube requires a video media type.", "MEDIA_TYPE_INVALID");
  }
  return { totalBytes, mimeType };
}

function cleanCaption(value: string): string {
  // Links are required in the first comment, never in the YouTube description.
  return value.replace(/https?:\/\/(?:www\.)?codak\.agency\/?/gi, "").trim();
}

function videoTitle(ctx: PublishContext): string {
  const fallback = cleanCaption(ctx.caption).split("\n")[0] ?? "";
  return (ctx.title?.trim() || fallback || "Shared via ContentForge").slice(0, 100);
}

export class YouTubePublisher implements Publisher {
  async setThumbnail(input: { accessToken: string; videoId: string; thumbnailUrl: string }): Promise<void> {
    let url: URL;
    try { url = new URL(input.thumbnailUrl); } catch { throw new PermanentPublishError("The YouTube thumbnail URL is invalid.", "THUMBNAIL_URL_INVALID"); }
    if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || url.hostname.endsWith(".local")) {
      throw new PermanentPublishError("The YouTube thumbnail must use a public HTTPS URL.", "THUMBNAIL_URL_UNSAFE");
    }
    let source: Response;
    try { source = await fetch(url, { redirect: "manual", cache: "no-store" }); }
    catch { throw new RetryablePublishError("Could not read the uploaded YouTube thumbnail.", "THUMBNAIL_READ"); }
    if (!source.ok || source.status >= 300) throw new PermanentPublishError(`Thumbnail source returned HTTP ${source.status}.`, "THUMBNAIL_SOURCE_INVALID");
    const contentType = source.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    const bytes = new Uint8Array(await source.arrayBuffer());
    if (!(contentType === "image/jpeg" || contentType === "image/png") || bytes.byteLength === 0 || bytes.byteLength > 10 * 1024 * 1024) {
      throw new PermanentPublishError("YouTube thumbnail must be a JPEG or PNG under 10 MB.", "THUMBNAIL_INVALID");
    }
    let ready = false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const statusResponse = await fetch(`${API_URL}/videos?part=processingDetails&id=${encodeURIComponent(input.videoId)}`, {
        headers: { Authorization: `Bearer ${input.accessToken}` },
      });
      if (!statusResponse.ok) await throwApiError(statusResponse);
      const status = await parseJson<{ items?: Array<{ processingDetails?: { processingStatus?: string } }> }>(statusResponse);
      const processingStatus = status?.items?.[0]?.processingDetails?.processingStatus;
      if (processingStatus === "succeeded") { ready = true; break; }
      if (processingStatus === "failed") throw new PermanentPublishError("YouTube could not process this video, so its thumbnail was not set.", "YOUTUBE_VIDEO_PROCESSING_FAILED");
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    if (!ready) throw new RetryablePublishError("YouTube is still processing the video; the thumbnail will be retried.", "THUMBNAIL_PROCESSING");
    const response = await fetch(`${UPLOAD_URL.replace("/videos", "/thumbnails/set")}?videoId=${encodeURIComponent(input.videoId)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${input.accessToken}`, "Content-Type": contentType, "Content-Length": String(bytes.byteLength) },
      body: bytes,
    });
    if (!response.ok) {
      const body = await parseJson<ApiErrorBody>(response);
      const reason = body?.error?.errors?.[0]?.reason;
      if (response.status === 429 || response.status >= 500 || reason === "processingFailure") {
        throw new RetryablePublishError(body?.error?.message ?? "YouTube is still processing the video thumbnail.", "THUMBNAIL_RETRYABLE");
      }
      throw new PermanentPublishError(body?.error?.message ?? `YouTube rejected the thumbnail (${response.status}).`, "THUMBNAIL_REJECTED");
    }
  }

  async publish(ctx: PublishContext, progress: UploadProgress | null): Promise<UploadStepResult> {
    const metadata = {
      snippet: {
        title: videoTitle(ctx),
        description: [cleanCaption(ctx.caption), "", "Published via ContentForge"].filter(Boolean).join("\n"),
        categoryId: "22",
      },
      status: { privacyStatus: ctx.privacy ?? "private", selfDeclaredMadeForKids: false },
    };

    let sessionUrl = progress?.sessionUrl;
    let totalBytes = progress?.totalBytes;
    let mimeType = progress?.mimeType;
    if (!sessionUrl) {
      const media = await inspectMedia(ctx.mediaUrl);
      totalBytes = media.totalBytes;
      mimeType = media.mimeType;
      let response: Response;
      try {
        response = await fetch(`${UPLOAD_URL}?uploadType=resumable&part=snippet,status`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${ctx.accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": String(totalBytes),
            "X-Upload-Content-Type": mimeType,
          },
          body: JSON.stringify(metadata),
        });
      } catch {
        throw new RetryablePublishError("Could not start the YouTube upload session.", "YOUTUBE_SESSION_START");
      }
      if (!response.ok) await throwApiError(response);
      sessionUrl = response.headers.get("location") ?? undefined;
      if (!sessionUrl) throw new RetryablePublishError("YouTube did not return an upload session.", "YOUTUBE_SESSION_MISSING");
      return {
        kind: "progress",
        progress: { sessionUrl, totalBytes, mimeType, nextOffset: 0 },
      };
    }

    if (!totalBytes || !mimeType) {
      throw new UnknownPublishError("The saved upload checkpoint is incomplete; manual review is required.", "UPLOAD_CHECKPOINT_INVALID");
    }

    let statusResponse: Response;
    try {
      statusResponse = await fetch(sessionUrl, {
        method: "PUT",
        headers: { Authorization: `Bearer ${ctx.accessToken}`, "Content-Length": "0", "Content-Range": `bytes */${totalBytes}` },
        body: new Uint8Array(),
      });
    } catch {
      throw new RetryablePublishError("Could not check the YouTube upload checkpoint.", "YOUTUBE_STATUS_CHECK");
    }
    if (statusResponse.status === 201) {
      const video = await parseJson<{ id?: string }>(statusResponse);
      if (!video?.id) throw new UnknownPublishError("YouTube completed the upload but returned no video ID.", "YOUTUBE_ID_MISSING");
      return { kind: "published", externalPostId: video.id, externalPostUrl: `https://www.youtube.com/watch?v=${video.id}` };
    }
    if (statusResponse.status === 404) {
      // Google's docs define 404 as an expired session. No video bytes from
      // this session can be continued; start a new session from byte zero.
      return this.publish(ctx, null);
    }
    if (statusResponse.status !== 308) await throwApiError(statusResponse);

    const range = statusResponse.headers.get("range");
    const offset = range ? Number(range.match(/-(\d+)$/)?.[1]) + 1 : 0;
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > totalBytes) {
      throw new UnknownPublishError("YouTube returned an invalid upload checkpoint.", "YOUTUBE_RANGE_INVALID");
    }
    if (offset >= totalBytes) {
      throw new RetryablePublishError("YouTube has all bytes but has not finalized the video yet.", "YOUTUBE_FINALIZING");
    }

    const end = Math.min(offset + CHUNK_BYTES, totalBytes) - 1;
    let mediaResponse: Response;
    try {
      mediaResponse = await fetch(ctx.mediaUrl, {
        headers: { Range: `bytes=${offset}-${end}` },
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      throw new RetryablePublishError("Could not read the next video chunk.", "MEDIA_CHUNK_READ");
    }
    if (mediaResponse.status !== 206) {
      throw new PermanentPublishError("The video source does not support byte-range downloads.", "MEDIA_RANGE_UNSUPPORTED");
    }
    const chunk = new Uint8Array(await mediaResponse.arrayBuffer());
    if (chunk.byteLength !== end - offset + 1) {
      throw new RetryablePublishError("The video source returned a partial chunk. It will be checked again safely.", "MEDIA_CHUNK_SHORT");
    }

    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(sessionUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${ctx.accessToken}`,
          "Content-Type": mimeType,
          "Content-Length": String(chunk.byteLength),
          "Content-Range": `bytes ${offset}-${end}/${totalBytes}`,
        },
        body: chunk,
      });
    } catch {
      // The next invocation asks Google for its accepted byte range before it
      // transfers anything, so a lost response never repeats an upload chunk.
      throw new RetryablePublishError("The YouTube chunk response was lost; checking the server checkpoint before resuming.", "YOUTUBE_CHUNK_RESPONSE_LOST");
    }
    if (uploadResponse.status === 201) {
      const video = await parseJson<{ id?: string }>(uploadResponse);
      if (!video?.id) throw new UnknownPublishError("YouTube completed the upload but returned no video ID.", "YOUTUBE_ID_MISSING");
      return { kind: "published", externalPostId: video.id, externalPostUrl: `https://www.youtube.com/watch?v=${video.id}` };
    }
    if (uploadResponse.status !== 308) await throwApiError(uploadResponse);
    const nextRange = uploadResponse.headers.get("range");
    const nextOffset = nextRange ? Number(nextRange.match(/-(\d+)$/)?.[1]) + 1 : 0;
    return {
      kind: "progress",
      progress: { sessionUrl, totalBytes, mimeType, nextOffset: Number.isSafeInteger(nextOffset) ? nextOffset : offset },
    };
  }

  async comment(ctx: { accessToken: string; externalPostId: string; text: string }): Promise<CommentResult> {
    let response: Response;
    try {
      response = await fetch(`${API_URL}/commentThreads?part=snippet`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ctx.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ snippet: { videoId: ctx.externalPostId, topLevelComment: { snippet: { textOriginal: ctx.text } } } }),
      });
    } catch {
      throw new UnknownPublishError("The comment result is uncertain; it will not be sent again automatically.", "YOUTUBE_COMMENT_UNKNOWN");
    }
    if (!response.ok) {
      if (response.status >= 500 || response.status === 429) {
        throw new UnknownPublishError("YouTube may have accepted the comment; it will not be sent again automatically.", "YOUTUBE_COMMENT_UNKNOWN");
      }
      await throwApiError(response);
    }
    const thread = await parseJson<{ id?: string; snippet?: { topLevelComment?: { id?: string } } }>(response);
    const commentId = thread?.snippet?.topLevelComment?.id;
    if (!commentId) throw new UnknownPublishError("YouTube accepted the comment but returned no comment ID.", "YOUTUBE_COMMENT_ID_MISSING");
    return { externalCommentId: commentId };
  }

  async refresh(connection: Connection): Promise<Connection> {
    if (!connection.refreshToken) throw new AuthExpiredPublishError("Reconnect YouTube to continue publishing.", "NO_REFRESH_TOKEN");
    const clientId = process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new PermanentPublishError("YouTube OAuth is not configured.", "YOUTUBE_NOT_CONFIGURED");
    let response: Response;
    try {
      response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: connection.refreshToken, grant_type: "refresh_token" }),
      });
    } catch {
      throw new RetryablePublishError("Could not refresh the YouTube token.", "YOUTUBE_REFRESH_NETWORK");
    }
    const json = await parseJson<{ access_token?: string; expires_in?: number; error?: string }>(response);
    const accessToken = json?.access_token;
    if (!response.ok || !accessToken) {
      if (json?.error === "invalid_grant" || response.status === 400) throw new AuthExpiredPublishError("Reconnect YouTube; its refresh token is no longer valid.", "AUTH_EXPIRED");
      await throwApiError(response);
    }
    return {
      ...connection,
      accessToken: accessToken!,
      expiresAt: json?.expires_in ? new Date(Date.now() + json.expires_in * 1000) : null,
    };
  }

  static encryptSession(url: string) { return encryptSecret(url); }
  static decryptSession(value: string) { return decryptSecret(value); }
}
