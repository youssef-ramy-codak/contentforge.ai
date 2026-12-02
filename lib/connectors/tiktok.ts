import type {
  AccountInfo,
  MediaInput,
  PlatformConnector,
  PublishParams,
  PublishResult,
  PlatformPublishStatus,
  TikTokCreatorInfo,
  TokenResponse,
  ValidationResult,
} from "./types";
import { fromApiError, PublishingError } from "./errors";
import { toBodyInit } from "./media";

const AUTH_BASE = "https://www.tiktok.com/v2/auth/authorize";
const API_BASE = "https://open.tiktokapis.com/v2";

/**
 * TikTok connector — publishes videos via the TikTok Content Posting API.
 * Access tokens expire after 24h; refresh tokens last ~365 days.
 */
export class TikTokConnector implements PlatformConnector {
  readonly platform = "tiktok" as const;

  private get clientKey(): string {
    const v = process.env.TIKTOK_CLIENT_KEY;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "TIKTOK_CLIENT_KEY is not set");
    return v;
  }

  private get clientSecret(): string {
    const v = process.env.TIKTOK_CLIENT_SECRET;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "TIKTOK_CLIENT_SECRET is not set");
    return v;
  }

  private redirectUri(): string {
    const uri = `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/tiktok`;
    // TikTok only accepts pre-registered https redirect URIs, so connecting
    // from http://localhost can never work.
    if (!uri.startsWith("https://")) {
      throw new PublishingError(
        "NOT_CONFIGURED",
        "TikTok requires an https redirect URI. Connect TikTok from the deployed site (NEXT_PUBLIC_APP_URL must be https)."
      );
    }
    return uri;
  }

  getAuthUrl(state: string): string {
    const url = new URL(AUTH_BASE);
    url.searchParams.set("client_key", this.clientKey);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "user.info.basic,video.publish");
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("state", state);
    return url.toString();
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
    const res = await fetch(`${API_BASE}/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: this.clientKey,
        client_secret: this.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: this.redirectUri(),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      refresh_expires_in?: number;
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
      scopes: ["user.info.basic", "video.publish"],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const res = await fetch(`${API_BASE}/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: this.clientKey,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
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
    const res = await fetch(
      `${API_BASE}/user/info/?fields=open_id,display_name,avatar_url`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const json = (await res.json().catch(() => ({}))) as {
      data?: { user?: { open_id?: string; display_name?: string; avatar_url?: string } };
      error?: unknown;
    };
    if (!res.ok) throw fromApiError(res.status, json);
    const user = json.data?.user;
    if (!user?.open_id) {
      throw new PublishingError("PERMISSION", "Could not fetch TikTok user info");
    }
    return {
      id: user.open_id,
      name: user.display_name ?? user.open_id,
      avatarUrl: user.avatar_url ?? null,
    };
  }

  async fetchCreatorInfo(accessToken: string): Promise<TikTokCreatorInfo> {
    const res = await fetch(`${API_BASE}/post/publish/creator_info/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: {
        privacy_level_options?: string[];
        comment_disabled?: boolean;
        duet_disabled?: boolean;
        stitch_disabled?: boolean;
        max_video_post_duration_sec?: number;
      };
      error?: { code?: string; message?: string };
    };
    if (!res.ok || !json.data?.privacy_level_options?.length) {
      throw fromApiError(res.status, json);
    }
    return {
      privacyLevelOptions: json.data.privacy_level_options,
      commentDisabled: json.data.comment_disabled ?? false,
      duetDisabled: json.data.duet_disabled ?? false,
      stitchDisabled: json.data.stitch_disabled ?? false,
      maxVideoPostDurationSec: json.data.max_video_post_duration_sec ?? null,
    };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    if (!media) {
      throw new PublishingError("MEDIA_INVALID", "TikTok requires a video file");
    }
    if (!media.buffer && !media.url) {
      throw new PublishingError("MEDIA_INVALID", "TikTok requires video bytes");
    }

    const options = params.options?.tiktok;
    if (!options?.consent || !options.privacyLevel) {
      throw new PublishingError("MEDIA_INVALID", "Choose TikTok privacy settings and confirm consent before publishing.");
    }
    const creatorInfo = await this.fetchCreatorInfo(params.accessToken);
    if (!creatorInfo.privacyLevelOptions.includes(options.privacyLevel)) {
      throw new PublishingError("PERMISSION", "The selected TikTok privacy setting is no longer available. Review the post settings and try again.");
    }
    if (
      (options.allowComment && creatorInfo.commentDisabled) ||
      (options.allowDuet && creatorInfo.duetDisabled) ||
      (options.allowStitch && creatorInfo.stitchDisabled)
    ) {
      throw new PublishingError("PERMISSION", "One or more TikTok interaction settings are unavailable for this account.");
    }
    if (
      creatorInfo.maxVideoPostDurationSec != null &&
      options.videoDurationSeconds != null &&
      options.videoDurationSeconds > creatorInfo.maxVideoPostDurationSec
    ) {
      throw new PublishingError("MEDIA_INVALID", `TikTok videos for this account must be at most ${creatorInfo.maxVideoPostDurationSec} seconds long.`);
    }

    // Upload in chunks read straight from storage with HTTP Range requests,
    // so the whole video is never held in memory.
    let totalSize = media.buffer?.length ?? media.fileSize;
    if (!totalSize && media.url) {
      const head = await fetch(media.url, { method: "HEAD" });
      totalSize = Number(head.headers.get("content-length")) || 0;
    }
    if (!totalSize) {
      throw new PublishingError("MEDIA_INVALID", "The selected TikTok video is empty.");
    }
    const totalChunkCount = Math.max(1, Math.ceil(totalSize / (64 * 1024 * 1024)));
    const chunkSize = Math.max(1, Math.floor(totalSize / totalChunkCount));

    const readChunk = async (offset: number, length: number): Promise<Buffer> => {
      if (media.buffer) return media.buffer.subarray(offset, offset + length);
      const res = await fetch(media.url!, {
        headers: { Range: `bytes=${offset}-${offset + length - 1}` },
      });
      if (!res.ok) throw new Error(`Failed to read the video: HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      // A server that ignores Range answers 200 with the whole file.
      return res.status === 206 ? bytes : bytes.subarray(offset, offset + length);
    };

    // 1) Initialize the video post → returns publish_id + upload_url
    const initRes = await fetch(`${API_BASE}/post/publish/video/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_info: {
          title: params.caption || "Shared via ContentForge",
          privacy_level: options.privacyLevel,
          disable_duet: !options.allowDuet,
          disable_comment: !options.allowComment,
          disable_stitch: !options.allowStitch,
          ...(Number.isInteger(options.videoCoverTimestampMs) ? { video_cover_timestamp_ms: options.videoCoverTimestampMs } : {}),
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: totalSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunkCount,
        },
      }),
    });
    const initJson = (await initRes.json().catch(() => ({}))) as {
      data?: { publish_id?: string; upload_url?: string };
      error?: unknown;
    };
    if (!initRes.ok || !initJson.data?.upload_url || !initJson.data.publish_id) {
      throw fromApiError(initRes.status, initJson);
    }
    const { publish_id, upload_url } = initJson.data;

    // 2) Upload the video bytes
    for (let index = 0; index < totalChunkCount; index++) {
      const offset = index * chunkSize;
      const length = (index === totalChunkCount - 1 ? totalSize : offset + chunkSize) - offset;
      const chunk = await readChunk(offset, length);
      const end = offset + chunk.length - 1;
      const uploadRes = await fetch(upload_url, {
        method: "PUT",
        headers: {
          "Content-Type": media.mimeType,
          "Content-Length": String(chunk.length),
          "Content-Range": `bytes ${offset}-${end}/${totalSize}`,
        },
        body: toBodyInit(chunk),
      });
      if (!uploadRes.ok) {
        const body = (await uploadRes.json().catch(() => ({}))) as { error?: unknown };
        throw fromApiError(uploadRes.status, body);
      }
    }

    return {
      platformPostId: publish_id,
      publishedAt: new Date(),
      processing: true,
    };
  }

  async getPublishStatus(accessToken: string, publishId: string): Promise<PlatformPublishStatus> {
    const res = await fetch(`${API_BASE}/post/publish/status/fetch/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: {
        status?: string;
        fail_reason?: string;
        publicaly_available_post_id?: Array<string | number>;
      };
      error?: { code?: string; message?: string };
    };
    if (!res.ok || !json.data?.status) throw fromApiError(res.status, json);

    if (json.data.status === "PUBLISH_COMPLETE") {
      const publicId = json.data.publicaly_available_post_id?.[0];
      return {
        status: "published",
        platformPostId: publicId == null ? publishId : String(publicId),
        platformPostUrl: publicId == null ? undefined : `https://www.tiktok.com/video/${publicId}`,
      };
    }
    if (json.data.status === "FAILED") {
      return {
        status: "failed",
        errorMessage: json.data.fail_reason || "TikTok could not publish this video.",
      };
    }
    return { status: "processing" };
  }

  validateMedia(media: MediaInput[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    for (const m of media) {
      if (!m.mimeType.startsWith("video/")) {
        errors.push("TikTok only supports video files.");
        continue;
      }
      if (!["video/mp4", "video/quicktime", "video/webm"].includes(m.mimeType)) {
        errors.push("TikTok supports MP4, MOV, or WebM video files.");
      }
      if (m.fileSize > 1024 * 1024 * 1024) {
        errors.push("TikTok videos must be under 1GB.");
      }
      if (!m.mimeType.includes("mp4")) {
        warnings.push("TikTok recommends MP4 (H.264) videos.");
      }
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
