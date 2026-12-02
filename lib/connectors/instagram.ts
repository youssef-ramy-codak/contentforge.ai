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

const GRAPH_BASE = "https://graph.facebook.com";
const API_VERSION = "v27.0";
const DIALOG_URL = `https://www.facebook.com/${API_VERSION}/dialog/oauth`;

/**
 * Instagram connector — publishes to an Instagram Business/Professional account
 * via the Meta Graph API (content publishing flow).
 */
export class InstagramConnector implements PlatformConnector {
  readonly platform = "instagram" as const;

  private get clientId(): string {
    const v = process.env.INSTAGRAM_CLIENT_ID;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "INSTAGRAM_CLIENT_ID is not set");
    return v;
  }

  private get clientSecret(): string {
    const v = process.env.INSTAGRAM_CLIENT_SECRET;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "INSTAGRAM_CLIENT_SECRET is not set");
    return v;
  }

  private redirectUri(): string {
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/instagram`;
  }

  getAuthUrl(state: string): string {
    const url = new URL(DIALOG_URL);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("response_type", "code");
    // instagram_content_publish (singular "publish") is the correct, currently
    // active permission name for this app's Instagram API use case — verified
    // directly against the Meta App Dashboard's Permissions & Features list.
    // "instagram_content_publishing" does not exist and the OAuth dialog
    // rejects it outright with "Invalid Scope".
    url.searchParams.set(
      "scope",
      "instagram_basic,instagram_content_publish,instagram_manage_comments,pages_show_list,pages_read_engagement,business_management"
    );
    url.searchParams.set("state", state);
    return url.toString();
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
    // Step 1: exchange code for a short-lived token
    const shortRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/oauth/access_token?` +
        new URLSearchParams({
          client_id: this.clientId,
          client_secret: this.clientSecret,
          redirect_uri: this.redirectUri(),
          code,
        })
    );
    const shortJson = (await shortRes.json().catch(() => ({}))) as {
      access_token?: string;
      error?: unknown;
    };
    if (!shortRes.ok || !shortJson.access_token) {
      throw fromApiError(shortRes.status, shortJson);
    }

    // Step 2: exchange short-lived token for a long-lived (60 day) token
    const longRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: this.clientId,
          client_secret: this.clientSecret,
          fb_exchange_token: shortJson.access_token,
        })
    );
    const longJson = (await longRes.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: unknown;
    };
    if (!longRes.ok || !longJson.access_token) {
      throw fromApiError(longRes.status, longJson);
    }

    return {
      accessToken: longJson.access_token,
      expiresAt: longJson.expires_in
        ? new Date(Date.now() + longJson.expires_in * 1000)
        : undefined,
      scopes: ["instagram_basic", "instagram_content_publish", "instagram_manage_comments", "pages_show_list", "pages_read_engagement"],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    // Meta: re-run fb_exchange_token with the current long-lived token
    const res = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: "fb_exchange_token",
          client_id: this.clientId,
          client_secret: this.clientSecret,
          fb_exchange_token: refreshToken,
        })
    );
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
    // List pages, find the first one linked to an Instagram business account
    const res = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/me/accounts?` +
        new URLSearchParams({
          fields: "id,name,access_token,instagram_business_account{id,username,profile_picture_url}",
          access_token: accessToken,
        })
    );
    const json = (await res.json().catch(() => ({}))) as {
      data?: Array<{
        id: string;
        name: string;
        access_token?: string;
        instagram_business_account?: {
          id: string;
          username?: string;
          profile_picture_url?: string;
        };
      }>;
      error?: unknown;
    };
    if (!res.ok) throw fromApiError(res.status, json);

    const page = json.data?.find((p) => p.instagram_business_account);
    const ig = page?.instagram_business_account;
    if (!page || !ig) {
      throw new PublishingError(
        "PERMISSION",
        "No Instagram business account is linked to this Facebook page. Connect one in Meta Business Suite first."
      );
    }
    if (!page.access_token) {
      throw new PublishingError("PERMISSION", "Meta did not return a Page access token for this Instagram account.");
    }
    return {
      id: ig.id,
      name: ig.username ?? page.name,
      avatarUrl: ig.profile_picture_url ?? null,
      accessToken: page.access_token,
    };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    if (!media?.url && !media?.buffer) {
      throw new PublishingError("MEDIA_INVALID", "Instagram requires a media file");
    }

    // Carousel: multiple images → create child containers, then a CAROUSEL container
    if ((params.media?.length ?? 0) > 1 && params.media!.every((m) => m.mimeType.startsWith("image/"))) {
      return this.publishCarousel(params);
    }

    const isVideo = media.mimeType.startsWith("video/");

    // 1) Create a container
    const containerBody: Record<string, string> = {
      caption: params.caption,
      access_token: params.accessToken,
    };
    if (isVideo) {
      containerBody.media_type = "REELS"; // Reels via Graph API; feed video uses VIDEO type
      if (media.url) containerBody.video_url = media.url;
      const thumbnailOffsetMs = params.options?.instagram?.thumbnailOffsetMs;
      if (Number.isInteger(thumbnailOffsetMs) && thumbnailOffsetMs! >= 0) {
        containerBody.thumb_offset = String(thumbnailOffsetMs);
      }
    } else if (media.url) {
      containerBody.image_url = media.url;
    }

    if (isVideo && !media.url) {
      throw new PublishingError(
        "MEDIA_INVALID",
        "Video publishing requires a public media URL (direct video_url upload is not supported by the Graph API)."
      );
    }

    const containerRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(containerBody),
      }
    );
    const containerJson = (await containerRes.json().catch(() => ({}))) as {
      id?: string;
      error?: unknown;
    };
    if (!containerRes.ok || !containerJson.id) {
      throw fromApiError(containerRes.status, containerJson);
    }
    const creationId = containerJson.id;

    // 2) Wait for the container to finish processing (videos take longer)
    await this.waitForContainer(creationId, params.accessToken, isVideo);

    // 3) Publish the container
    const pubRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ creation_id: creationId, access_token: params.accessToken }),
      }
    );
    const pubJson = (await pubRes.json().catch(() => ({}))) as {
      id?: string;
      error?: unknown;
    };
    if (!pubRes.ok || !pubJson.id) {
      throw fromApiError(pubRes.status, pubJson);
    }

    return {
      platformPostId: pubJson.id,
      platformPostUrl: `https://www.instagram.com/p/${pubJson.id}/`,
      publishedAt: new Date(),
    };
  }

  async comment(params: { accessToken: string; externalPostId: string; text: string }): Promise<{ externalCommentId: string }> {
    let response: Response;
    try {
      response = await fetch(`${GRAPH_BASE}/${API_VERSION}/${encodeURIComponent(params.externalPostId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ message: params.text, access_token: params.accessToken }),
      });
    } catch {
      throw new PublishingError("NETWORK", "Instagram's comment result is uncertain; it will not be repeated automatically.", true);
    }
    const json = await response.json().catch(() => ({})) as { id?: string; error?: unknown };
    if (!response.ok) throw fromApiError(response.status, json);
    if (!json.id) throw new PublishingError("NETWORK", "Instagram accepted the comment request but returned no comment ID; verify it before retrying.", true);
    return { externalCommentId: json.id };
  }

  /** Publish a carousel of images (2–10). */
  private async publishCarousel(params: PublishParams): Promise<PublishResult> {
    const images = params.media!.slice(0, 10);

    // 1) Create one child container per image
    const childIds: string[] = [];
    for (const img of images) {
      if (!img.url) {
        throw new PublishingError(
          "MEDIA_INVALID",
          "Carousel images require public media URLs"
        );
      }
      const res = await fetch(`${GRAPH_BASE}/${API_VERSION}/${params.accountId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          image_url: img.url,
          is_carousel_item: "true",
          access_token: params.accessToken,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: unknown;
      };
      if (!res.ok || !json.id) throw fromApiError(res.status, json);
      childIds.push(json.id);
    }

    // 2) Create the CAROUSEL container referencing the children
    const carouselRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          media_type: "CAROUSEL",
          children: childIds.join(","),
          caption: params.caption,
          access_token: params.accessToken,
        }),
      }
    );
    const carouselJson = (await carouselRes.json().catch(() => ({}))) as {
      id?: string;
      error?: unknown;
    };
    if (!carouselRes.ok || !carouselJson.id) {
      throw fromApiError(carouselRes.status, carouselJson);
    }

    // 3) Wait for processing, then publish
    await this.waitForContainer(carouselJson.id, params.accessToken, false);
    const pubRes = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          creation_id: carouselJson.id,
          access_token: params.accessToken,
        }),
      }
    );
    const pubJson = (await pubRes.json().catch(() => ({}))) as {
      id?: string;
      error?: unknown;
    };
    if (!pubRes.ok || !pubJson.id) throw fromApiError(pubRes.status, pubJson);

    return {
      platformPostId: pubJson.id,
      platformPostUrl: `https://www.instagram.com/p/${pubJson.id}/`,
      publishedAt: new Date(),
    };
  }

  private async waitForContainer(
    creationId: string,
    accessToken: string,
    isVideo: boolean
  ): Promise<void> {
    // Keep polling short so the Vercel function stays under 60s.
    // If not ready yet, the retryable error lets the job queue reschedule.
    const maxAttempts = isVideo ? 10 : 10; // ~30s
    for (let i = 0; i < maxAttempts; i++) {
      const res = await fetch(
        `${GRAPH_BASE}/${API_VERSION}/${creationId}?fields=status_code,status&access_token=${accessToken}`
      );
      const json = (await res.json().catch(() => ({}))) as {
        status_code?: string;
        status?: string;
        error?: unknown;
      };
      if (!res.ok) throw fromApiError(res.status, json);
      if (json.status_code === "FINISHED") return;
      if (json.status_code === "ERROR") {
        throw new PublishingError(
          "PLATFORM",
          `Instagram rejected the media container: ${json.status ?? "unknown error"}`
        );
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
    throw new PublishingError(
      "PLATFORM",
      "Instagram media container timed out during processing.",
      true
    );
  }

  validateMedia(media: MediaInput[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const m of media) {
      const isImage = m.mimeType.startsWith("image/");
      const isVideo = m.mimeType.startsWith("video/");
      if (!isImage && !isVideo) {
        errors.push(`Unsupported file type: ${m.mimeType}`);
        continue;
      }
      if (isImage && m.mimeType !== "image/jpeg") {
        errors.push("Instagram publishing requires JPEG images.");
      }
      if (isVideo && m.mimeType !== "video/mp4" && m.mimeType !== "video/quicktime") {
        errors.push("Instagram supports MP4 or MOV videos only.");
      }
      if (isVideo && m.fileSize > 100 * 1024 * 1024) {
        errors.push("Instagram videos must be under 100MB.");
      }
      if (isVideo && m.fileSize > 8 * 1024 * 1024) {
        warnings.push("Large videos may take longer to process.");
      }
      if (isImage && m.fileSize > 8 * 1024 * 1024) {
        errors.push("Instagram images must be under 8MB.");
      }
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
