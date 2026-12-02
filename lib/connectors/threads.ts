import type { AccountInfo, PlatformConnector, PublishParams, PublishResult, TokenResponse, ValidationResult } from "./types";
import { fromApiError, PublishingError } from "./errors";

const GRAPH = "https://graph.threads.com";
const API = `${GRAPH}/v1.0`;
const AUTHORIZE = "https://threads.com/oauth/authorize";
const TOKEN = `${GRAPH}/oauth/access_token`;

type GraphResult = { id?: string; access_token?: string; expires_in?: number; username?: string; error?: unknown };

export class ThreadsConnector implements PlatformConnector {
  readonly platform = "threads" as const;

  private get clientId() {
    const value = process.env.THREADS_CLIENT_ID;
    if (!value) throw new PublishingError("NOT_CONFIGURED", "THREADS_CLIENT_ID is not set");
    return value;
  }
  private get clientSecret() {
    const value = process.env.THREADS_CLIENT_SECRET;
    if (!value) throw new PublishingError("NOT_CONFIGURED", "THREADS_CLIENT_SECRET is not set");
    return value;
  }
  private redirectUri() {
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/threads`;
  }

  getAuthUrl(state: string) {
    const url = new URL(AUTHORIZE);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("scope", "threads_basic,threads_content_publish,threads_manage_replies");
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", state);
    return url.toString();
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
    let response: Response;
    try {
      response = await fetch(TOKEN, {
        method: "POST",
        body: new URLSearchParams({
          client_id: this.clientId,
          client_secret: this.clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: this.redirectUri(),
        }),
      });
    } catch {
      throw new PublishingError("NETWORK", "Could not exchange the Threads authorization code.", true);
    }
    const short = await response.json().catch(() => ({})) as GraphResult;
    if (!response.ok || !short.access_token) throw fromApiError(response.status, short);
    const longResponse = await fetch(`${GRAPH}/access_token?${new URLSearchParams({
      grant_type: "th_exchange_token", client_secret: this.clientSecret, access_token: short.access_token,
    })}`);
    const long = await longResponse.json().catch(() => ({})) as GraphResult;
    if (!longResponse.ok || !long.access_token) throw fromApiError(longResponse.status, long);
    return {
      accessToken: long.access_token,
      refreshToken: long.access_token,
      expiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : undefined,
      scopes: ["threads_basic", "threads_content_publish", "threads_manage_replies"],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const response = await fetch(`${GRAPH}/refresh_access_token?${new URLSearchParams({
      grant_type: "th_refresh_token", access_token: refreshToken,
    })}`);
    const json = await response.json().catch(() => ({})) as GraphResult;
    if (!response.ok || !json.access_token) throw fromApiError(response.status, json);
    return {
      accessToken: json.access_token,
      refreshToken: json.access_token,
      expiresAt: json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : undefined,
    };
  }

  async fetchAccountInfo(accessToken: string): Promise<AccountInfo> {
    const response = await fetch(`${API}/me?${new URLSearchParams({ fields: "id,username", access_token: accessToken })}`);
    const json = await response.json().catch(() => ({})) as GraphResult;
    if (!response.ok || !json.id) throw fromApiError(response.status, json);
    return { id: json.id, name: json.username ?? json.id };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    if ((params.media?.length ?? 0) > 1) {
      throw new PublishingError("MEDIA_INVALID", "Threads currently accepts one media item per scheduled post.");
    }
    if (media && !media.url) throw new PublishingError("MEDIA_INVALID", "Threads requires a public media URL.");
    const form = new URLSearchParams({
      media_type: media ? media.mimeType.startsWith("video/") ? "VIDEO" : "IMAGE" : "TEXT",
      text: params.caption,
      access_token: params.accessToken,
    });
    if (media?.url) form.set(media.mimeType.startsWith("video/") ? "video_url" : "image_url", media.url);
    let createResponse: Response;
    try {
      createResponse = await fetch(`${API}/${encodeURIComponent(params.accountId)}/threads`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
      });
    } catch {
      throw new PublishingError("NETWORK", "Threads container creation was interrupted.", true);
    }
    const container = await createResponse.json().catch(() => ({})) as GraphResult;
    if (!createResponse.ok) throw fromApiError(createResponse.status, container);
    if (!container.id) throw new PublishingError("NETWORK", "Threads accepted the container request but returned no ID; verify the account before retrying.", true);

    // Meta's official flow recommends a 30-second processing window before publish.
    await new Promise((resolve) => setTimeout(resolve, 30_000));
    let publishResponse: Response;
    try {
      publishResponse = await fetch(`${API}/${encodeURIComponent(params.accountId)}/threads_publish`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ creation_id: container.id, access_token: params.accessToken }),
      });
    } catch {
      throw new PublishingError("NETWORK", "Threads may have published the post; its result needs manual review.", true);
    }
    const published = await publishResponse.json().catch(() => ({})) as GraphResult;
    if (!publishResponse.ok) throw fromApiError(publishResponse.status, published);
    if (!published.id) throw new PublishingError("NETWORK", "Threads accepted the publish request but returned no post ID; verify it before retrying.", true);
    return {
      platformPostId: published.id,
      publishedAt: new Date(),
    };
  }

  async comment(params: { accessToken: string; accountId: string; externalPostId: string; text: string }) {
    const form = new URLSearchParams({
      media_type: "TEXT", text: params.text, reply_to_id: params.externalPostId,
      access_token: params.accessToken,
    });
    let createResponse: Response;
    try {
      createResponse = await fetch(`${API}/${encodeURIComponent(params.accountId)}/threads`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form,
      });
    } catch {
      throw new PublishingError("NETWORK", "Threads reply creation is uncertain; it will not be repeated automatically.", true);
    }
    const container = await createResponse.json().catch(() => ({})) as GraphResult;
    if (!createResponse.ok) throw fromApiError(createResponse.status, container);
    if (!container.id) throw new PublishingError("NETWORK", "Threads accepted the reply container request but returned no ID; verify before retrying.", true);
    await new Promise((resolve) => setTimeout(resolve, 30_000));
    let publishResponse: Response;
    try {
      publishResponse = await fetch(`${API}/${encodeURIComponent(params.accountId)}/threads_publish`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ creation_id: container.id, access_token: params.accessToken }),
      });
    } catch {
      throw new PublishingError("NETWORK", "Threads may have accepted the reply; it will not be repeated automatically.", true);
    }
    const reply = await publishResponse.json().catch(() => ({})) as GraphResult;
    if (!publishResponse.ok) throw fromApiError(publishResponse.status, reply);
    if (!reply.id) throw new PublishingError("NETWORK", "Threads accepted the reply publish request but returned no ID; verify before retrying.", true);
    return { externalCommentId: reply.id };
  }

  validateMedia(media: NonNullable<PublishParams["media"]>): ValidationResult {
    if (media.length > 1) return { valid: false, errors: ["Threads currently accepts one media item per post."], warnings: [] };
    if (media.some((item) => !["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(item.mimeType))) {
      return { valid: false, errors: ["Threads accepts JPEG/PNG images and MP4/MOV videos."], warnings: [] };
    }
    if (media.some((item) => item.mimeType.startsWith("video/") && item.fileSize > 1024 * 1024 * 1024)) {
      return { valid: false, errors: ["Threads videos must be under 1GB."], warnings: [] };
    }
    return { valid: true, errors: [], warnings: [] };
  }
}
