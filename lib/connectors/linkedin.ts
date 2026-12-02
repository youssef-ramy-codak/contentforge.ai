import type {
  AccountInfo,
  MediaInput,
  PlatformConnector,
  PublishParams,
  PublishResult,
  TokenResponse,
  ValidationResult,
} from "./types";
import { fromApiError, PublishingError } from "./errors";
import { toBodyInit } from "./media";

const AUTH_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const API_URL = "https://api.linkedin.com";
// LinkedIn supports each versioned release for a minimum of 1 year, then
// returns 426 NONEXISTENT_VERSION. Bump this (format YYYYMM) periodically —
// check https://learn.microsoft.com/en-us/linkedin/marketing/versioning
// for the latest supported version.
const API_VERSION = "202609";

/**
 * LinkedIn connector — publishes text/image posts via the
 * LinkedIn Share API (rest/posts).
 */
export class LinkedInConnector implements PlatformConnector {
  readonly platform = "linkedin" as const;

  private get clientId(): string {
    const v = process.env.LINKEDIN_CLIENT_ID;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "LINKEDIN_CLIENT_ID is not set");
    return v;
  }

  private get clientSecret(): string {
    const v = process.env.LINKEDIN_CLIENT_SECRET;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "LINKEDIN_CLIENT_SECRET is not set");
    return v;
  }

  private redirectUri(): string {
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/linkedin`;
  }

  getAuthUrl(state: string): string {
    const url = new URL(AUTH_URL);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("state", state);
    url.searchParams.set("scope", "w_member_social w_member_social_feed profile openid email");
    return url.toString();
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri(),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: unknown;
    };
    if (!res.ok || !json.access_token) {
      throw fromApiError(res.status, json);
    }
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: json.expires_in
        ? new Date(Date.now() + json.expires_in * 1000)
        : undefined,
      scopes: ["w_member_social", "w_member_social_feed", "profile", "openid", "email"],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: unknown;
    };
    if (!res.ok || !json.access_token) {
      throw fromApiError(res.status, json);
    }
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? refreshToken,
      expiresAt: json.expires_in
        ? new Date(Date.now() + json.expires_in * 1000)
        : undefined,
    };
  }

  async fetchAccountInfo(accessToken: string): Promise<AccountInfo> {
    const res = await fetch(`${API_URL}/v2/userinfo`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const json = (await res.json().catch(() => ({}))) as {
      sub?: string;
      name?: string;
      picture?: string;
      error?: unknown;
    };
    if (!res.ok || !json.sub) {
      throw fromApiError(res.status, json);
    }
    return {
      id: json.sub,
      name: json.name ?? json.sub,
      avatarUrl: json.picture ?? null,
    };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    const author = `urn:li:person:${params.accountId}`;

    const basePost: Record<string, unknown> = {
      author,
      commentary: params.caption,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
    };

    // Image posts require a registered asset first; video posts require the
    // multi-part upload + processing flow below.
    if (media && media.mimeType.startsWith("image/")) {
      const assetId = await this.registerImage(media, params.accessToken, author);
      basePost.content = {
        media: { id: assetId, altText: params.caption.slice(0, 500) },
      };
    } else if (media && media.mimeType.startsWith("video/")) {
      const videoUrn = await this.uploadVideo(media, params.accessToken, author, params.thumbnail);
      basePost.content = {
        media: { id: videoUrn },
      };
    }

    const res = await fetch(`${API_URL}/rest/posts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": API_VERSION,
      },
      body: JSON.stringify(basePost),
    });

    // A successful create returns 201 with an empty body; the post's URN is
    // in the x-restli-id response header, not the JSON body.
    const postId = res.headers.get("x-restli-id") ?? res.headers.get("x-linkedin-id");
    if (!res.ok || !postId) {
      const json = await res.json().catch(() => ({}));
      throw fromApiError(res.status, json);
    }

    return {
      platformPostId: postId,
      platformPostUrl: `https://www.linkedin.com/feed/update/${postId}`,
      publishedAt: new Date(),
    };
  }

  async comment(params: { accessToken: string; accountId: string; externalPostId: string; text: string }): Promise<{ externalCommentId: string }> {
    const actor = `urn:li:person:${params.accountId}`;
    let response: Response;
    try {
      response = await fetch(`${API_URL}/rest/socialActions/${encodeURIComponent(params.externalPostId)}/comments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
          "LinkedIn-Version": API_VERSION,
        },
        body: JSON.stringify({ actor, object: params.externalPostId, message: { text: params.text } }),
      });
    } catch {
      throw new PublishingError("NETWORK", "LinkedIn's comment result is uncertain; it will not be repeated automatically.", true);
    }
    const commentId = response.headers.get("x-restli-id");
    if (!response.ok) {
      const json = await response.json().catch(() => ({}));
      throw fromApiError(response.status, json);
    }
    if (!commentId) throw new PublishingError("NETWORK", "LinkedIn accepted the comment request but returned no comment ID; verify it before retrying.", true);
    return { externalCommentId: commentId };
  }

  private async registerImage(
    media: MediaInput,
    accessToken: string,
    ownerUrn: string
  ): Promise<string> {
    const initRes = await fetch(`${API_URL}/rest/images?action=initializeUpload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": API_VERSION,
      },
      body: JSON.stringify({
        initializeUploadRequest: { owner: ownerUrn },
      }),
    });
    const initJson = (await initRes.json().catch(() => ({}))) as {
      value?: { uploadUrl?: string; image?: string };
      error?: unknown;
    };
    if (!initRes.ok || !initJson.value?.uploadUrl) {
      throw fromApiError(initRes.status, initJson);
    }

    const buffer =
      media.buffer ?? Buffer.from(await (await fetch(media.url!)).arrayBuffer());

    const uploadRes = await fetch(initJson.value.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": media.mimeType },
      body: toBodyInit(buffer),
    });
    if (!uploadRes.ok) {
      const body = (await uploadRes.json().catch(() => ({}))) as { error?: unknown };
      throw fromApiError(uploadRes.status, body);
    }

    return initJson.value.image!;
  }

  /**
   * Uploads a video via LinkedIn's multi-part Videos API and waits for
   * processing to finish, returning the video URN to attach to the post.
   */
  private async uploadVideo(
    media: MediaInput,
    accessToken: string,
    ownerUrn: string,
    thumbnail?: MediaInput
  ): Promise<string> {
    const buffer =
      media.buffer ?? Buffer.from(await (await fetch(media.url!)).arrayBuffer());

    const initRes = await fetch(`${API_URL}/rest/videos?action=initializeUpload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": API_VERSION,
      },
      body: JSON.stringify({
        initializeUploadRequest: {
          owner: ownerUrn,
          fileSizeBytes: buffer.length,
          uploadCaptions: false,
          uploadThumbnail: Boolean(thumbnail?.url),
        },
      }),
    });
    const initJson = (await initRes.json().catch(() => ({}))) as {
      value?: {
        video?: string;
        thumbnailUploadUrl?: string;
        uploadInstructions?: Array<{ uploadUrl: string; firstByte: number; lastByte: number }>;
      };
      error?: unknown;
    };
    if (!initRes.ok || !initJson.value?.video || !initJson.value.uploadInstructions?.length) {
      throw fromApiError(initRes.status, initJson);
    }
    const videoUrn = initJson.value.video;

    // Upload each byte-range part LinkedIn asked for, collecting the ETag
    // each PUT returns — those ETags are what finalizeUpload expects back.
    const partIds: string[] = [];
    for (const part of initJson.value.uploadInstructions) {
      const chunk = buffer.subarray(part.firstByte, part.lastByte + 1);
      const uploadRes = await fetch(part.uploadUrl, {
        method: "PUT",
        body: toBodyInit(Buffer.from(chunk)),
      });
      if (!uploadRes.ok) {
        const body = (await uploadRes.json().catch(() => ({}))) as { error?: unknown };
        throw fromApiError(uploadRes.status, body);
      }
      const etag = uploadRes.headers.get("etag") ?? uploadRes.headers.get("ETag");
      if (!etag) {
        throw new PublishingError(
          "PLATFORM",
          "LinkedIn did not return an ETag for an uploaded video part."
        );
      }
      partIds.push(etag);
    }

    if (thumbnail?.url && initJson.value.thumbnailUploadUrl) {
      const thumbnailRes = await fetch(thumbnail.url);
      if (!thumbnailRes.ok) throw new PublishingError("MEDIA_INVALID", "Could not read the uploaded LinkedIn thumbnail.");
      const uploadRes = await fetch(initJson.value.thumbnailUploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream", "media-type-family": "STILLIMAGE" },
        body: toBodyInit(Buffer.from(await thumbnailRes.arrayBuffer())),
      });
      if (!uploadRes.ok) {
        const body = (await uploadRes.json().catch(() => ({}))) as { error?: unknown };
        throw fromApiError(uploadRes.status, body);
      }
    } else if (thumbnail?.url) {
      throw new PublishingError("PLATFORM", "LinkedIn did not return a thumbnail upload URL.");
    }

    const finalizeRes = await fetch(`${API_URL}/rest/videos?action=finalizeUpload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": API_VERSION,
      },
      body: JSON.stringify({
        finalizeUploadRequest: {
          video: videoUrn,
          uploadToken: "",
          uploadedPartIds: partIds,
        },
      }),
    });
    if (!finalizeRes.ok) {
      const body = (await finalizeRes.json().catch(() => ({}))) as { error?: unknown };
      throw fromApiError(finalizeRes.status, body);
    }

    await this.waitForVideoProcessing(videoUrn, accessToken);
    return videoUrn;
  }

  /** Polls LinkedIn's video status until it's AVAILABLE (or fails/times out). */
  private async waitForVideoProcessing(videoUrn: string, accessToken: string): Promise<void> {
    // Keep polling short (~30s) so the Vercel function stays under 60s total.
    // If not ready yet, the retryable error lets the job queue reschedule.
    const maxAttempts = 10;
    for (let i = 0; i < maxAttempts; i++) {
      const res = await fetch(`${API_URL}/rest/videos/${encodeURIComponent(videoUrn)}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "LinkedIn-Version": API_VERSION,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      });
      const json = (await res.json().catch(() => ({}))) as { status?: string; error?: unknown };
      if (!res.ok) throw fromApiError(res.status, json);
      if (json.status === "AVAILABLE") return;
      if (json.status === "PROCESSING_FAILED") {
        throw new PublishingError("PLATFORM", "LinkedIn failed to process the uploaded video.");
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
    throw new PublishingError("PLATFORM", "LinkedIn video processing timed out.", true);
  }

  validateMedia(media: MediaInput[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    for (const m of media) {
      const isImage = m.mimeType.startsWith("image/");
      const isVideo = m.mimeType.startsWith("video/");
      if (!isImage && !isVideo) {
        errors.push("LinkedIn only supports image or video files.");
        continue;
      }
      if (isImage && m.fileSize > 5 * 1024 * 1024) {
        errors.push("LinkedIn images must be under 5MB.");
      }
      if (isVideo && m.fileSize > 200 * 1024 * 1024) {
        errors.push("LinkedIn videos must be under 200MB.");
      }
      if (isVideo) {
        warnings.push("Large videos may take a minute or two to finish processing before the post goes live.");
      }
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
