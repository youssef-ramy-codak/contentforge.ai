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

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos";
const API_URL = "https://www.googleapis.com/youtube/v3";
// Scope justifications and official references: docs/publishing/youtube.md.
export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.force-ssl",
] as const;

/**
 * YouTube connector — uploads videos via the YouTube Data API
 * resumable upload protocol.
 */
export class YouTubeConnector implements PlatformConnector {
  readonly platform = "youtube" as const;

  private get clientId(): string {
    const v = process.env.YOUTUBE_CLIENT_ID;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "YOUTUBE_CLIENT_ID is not set");
    return v;
  }

  private get clientSecret(): string {
    const v = process.env.YOUTUBE_CLIENT_SECRET;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "YOUTUBE_CLIENT_SECRET is not set");
    return v;
  }

  private redirectUri(): string {
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/youtube`;
  }

  getAuthUrl(state: string, codeChallenge?: string): string {
    const url = new URL(AUTH_URL);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("response_type", "code");
    url.searchParams.set(
      "scope",
      YOUTUBE_SCOPES.join(" ")
    );
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent"); // forces refresh_token
    url.searchParams.set("state", state);
    if (codeChallenge) {
      url.searchParams.set("code_challenge", codeChallenge);
      url.searchParams.set("code_challenge_method", "S256");
    }
    return url.toString();
  }

  async exchangeCodeForToken(code: string, codeVerifier?: string): Promise<TokenResponse> {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: this.redirectUri(),
        ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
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
      scopes: [...YOUTUBE_SCOPES],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: unknown;
    };
    if (!res.ok || !json.access_token) {
      throw fromApiError(res.status, json);
    }
    return {
      accessToken: json.access_token,
      expiresAt: json.expires_in
        ? new Date(Date.now() + json.expires_in * 1000)
        : undefined,
    };
  }

  async fetchAccountInfo(accessToken: string): Promise<AccountInfo> {
    const res = await fetch(`${API_URL}/channels?part=snippet&mine=true`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const json = (await res.json().catch(() => ({}))) as {
      items?: Array<{
        id: string;
        snippet?: { title?: string; thumbnails?: { default?: { url?: string } } };
      }>;
      error?: unknown;
    };
    if (!res.ok) throw fromApiError(res.status, json);
    const channel = json.items?.[0];
    if (!channel) {
      throw new PublishingError("PERMISSION", "No YouTube channel found for this account");
    }
    return {
      id: channel.id,
      name: channel.snippet?.title ?? channel.id,
      avatarUrl: channel.snippet?.thumbnails?.default?.url ?? null,
    };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    if (!media?.buffer && !media?.url) {
      throw new PublishingError("MEDIA_INVALID", "YouTube requires a video file");
    }
    if (!media.mimeType.startsWith("video/")) {
      throw new PublishingError("MEDIA_INVALID", "YouTube requires a video file");
    }

    // Stream the video from storage straight into the upload instead of
    // buffering the whole file in memory (large videos exhaust a serverless
    // function otherwise).
    let source: { body: BodyInit; size: number };
    if (media.buffer) {
      source = { body: toBodyInit(media.buffer), size: media.buffer.length };
    } else {
      const download = await fetch(media.url!);
      if (!download.ok || !download.body) {
        throw new PublishingError("MEDIA_INVALID", `Could not read the video file (HTTP ${download.status})`);
      }
      const size = Number(download.headers.get("content-length")) || media.fileSize;
      if (!size) throw new PublishingError("MEDIA_INVALID", "Could not determine the video size");
      source = { body: download.body as unknown as BodyInit, size };
    }

    // Title: explicit option, else the caption's first line (hashtags removed).
    const clean = (params.options?.youtube?.title ?? params.caption.split("\n")[0] ?? "")
      .replace(/#[\p{L}\p{N}_]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    const title = clean.slice(0, 100) || "Shared via ContentForge";
    const privacyStatus = params.options?.youtube?.privacy ?? "public";

    // Extract hashtags (max 15, deduped, no '#') as YouTube tags.
    const tags = [
      ...new Set(
        (params.caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.slice(1))
      ),
    ].slice(0, 15);

    const description = [params.caption.trim(), "", "Published via ContentForge"].join("\n");

    // 1) Initialize resumable session → Location header
    const metadata = JSON.stringify({
      snippet: {
        title,
        description,
        tags,
        categoryId: "22", // People & Blogs
      },
      // YouTube may still force private visibility for API projects that
      // have not passed its compliance audit.
      status: { privacyStatus, selfDeclaredMadeForKids: false },
    });

    const initRes = await fetch(
      `${UPLOAD_URL}?uploadType=resumable&part=snippet,status`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": media.mimeType,
          "X-Upload-Content-Length": String(source.size),
        },
        body: metadata,
      }
    );
    if (!initRes.ok) {
      const body = (await initRes.json().catch(() => ({}))) as { error?: unknown };
      throw fromApiError(initRes.status, body);
    }
    const location = initRes.headers.get("location");
    if (!location) {
      throw new PublishingError("PLATFORM", "YouTube resumable upload: missing location");
    }

    // 2) Upload the bytes
    const uploadRes = await fetch(location, {
      method: "PUT",
      headers: { "Content-Type": media.mimeType, "Content-Length": String(source.size) },
      body: source.body,
      // Required by Node's fetch when the body is a stream.
      ...({ duplex: "half" } as Record<string, unknown>),
    });
    const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
      id?: string;
      error?: unknown;
    };
    if (!uploadRes.ok || !uploadJson.id) {
      throw fromApiError(uploadRes.status, uploadJson);
    }

    return {
      platformPostId: uploadJson.id,
      platformPostUrl: `https://www.youtube.com/watch?v=${uploadJson.id}`,
      publishedAt: new Date(),
    };
  }

  validateMedia(media: MediaInput[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    for (const m of media) {
      if (!m.mimeType.startsWith("video/")) {
        errors.push("YouTube only supports video files.");
        continue;
      }
      if (m.fileSize > 256 * 1024 * 1024 * 1024) {
        errors.push("YouTube videos must be under 256GB.");
      }
      if (!m.mimeType.includes("mp4") && !m.mimeType.includes("mov") && !m.mimeType.includes("webm")) {
        warnings.push("YouTube recommends MP4 (H.264) videos.");
      }
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
