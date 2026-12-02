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
 * Facebook connector — publishes text/photos to a Facebook Page
 * via the Meta Graph API.
 */
export class FacebookConnector implements PlatformConnector {
  readonly platform = "facebook" as const;

  private get clientId(): string {
    const v = process.env.FACEBOOK_CLIENT_ID;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "FACEBOOK_CLIENT_ID is not set");
    return v;
  }

  private get clientSecret(): string {
    const v = process.env.FACEBOOK_CLIENT_SECRET;
    if (!v) throw new PublishingError("NOT_CONFIGURED", "FACEBOOK_CLIENT_SECRET is not set");
    return v;
  }

  private redirectUri(): string {
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/publishing/callback/facebook`;
  }

  getAuthUrl(state: string): string {
    const url = new URL(DIALOG_URL);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectUri());
    url.searchParams.set("response_type", "code");
    url.searchParams.set(
      "scope",
      "pages_show_list,pages_manage_posts,pages_read_engagement,pages_manage_engagement"
    );
    url.searchParams.set("state", state);
    return url.toString();
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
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
      scopes: ["pages_show_list", "pages_manage_posts", "pages_read_engagement", "pages_manage_engagement"],
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenResponse> {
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
    const res = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/me/accounts?` +
        new URLSearchParams({
          fields: "id,name,access_token,picture{url}",
          access_token: accessToken,
        })
    );
    const json = (await res.json().catch(() => ({}))) as {
      data?: Array<{
        id: string;
        name: string;
        access_token?: string;
        picture?: { data?: { url?: string } };
      }>;
      error?: unknown;
    };
    if (!res.ok) throw fromApiError(res.status, json);
    const page = json.data?.[0];
    if (!page) {
      throw new PublishingError(
        "PERMISSION",
        "No Facebook pages found. The user must be an admin of at least one page."
      );
    }
    if (!page.access_token) {
      throw new PublishingError("PERMISSION", "Meta did not return a Page access token for this Facebook account.");
    }
    return {
      id: page.id,
      name: page.name,
      avatarUrl: page.picture?.data?.url ?? null,
      accessToken: page.access_token,
    };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const media = params.media?.[0];
    const caption = params.caption || undefined;

    // Publish a Facebook Page carousel by attaching unpublished photos to one
    // feed post. The composer already limits carousels to images.
    if ((params.media?.length ?? 0) > 1) {
      const photoIds: string[] = [];
      for (const image of params.media ?? []) {
        if (!image.mimeType.startsWith("image/") || !image.url) {
          throw new PublishingError("MEDIA_INVALID", "Facebook carousels require public image URLs");
        }
        const photoRes = await fetch(`${GRAPH_BASE}/${API_VERSION}/${params.accountId}/photos`, {
          method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            url: image.url,
          published: "false",
            access_token: params.accessToken,
          }),
        });
        const photoJson = (await photoRes.json().catch(() => ({}))) as {
          id?: string;
          error?: unknown;
        };
        if (!photoRes.ok || !photoJson.id) throw fromApiError(photoRes.status, photoJson);
        photoIds.push(photoJson.id);
      }

      const feedRes = await fetch(`${GRAPH_BASE}/${API_VERSION}/${params.accountId}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams([
          ["message", params.caption],
          ...photoIds.map((id, index) => [`attached_media[${index}]`, JSON.stringify({ media_fbid: id })] as [string, string]),
          ["access_token", params.accessToken],
        ]),
      });
      const feedJson = (await feedRes.json().catch(() => ({}))) as { id?: string; error?: unknown };
      if (!feedRes.ok || !feedJson.id) throw fromApiError(feedRes.status, feedJson);
      return {
        platformPostId: feedJson.id,
        platformPostUrl: `https://www.facebook.com/${feedJson.id}`,
        publishedAt: new Date(),
      };
    }

    // Text-only post to page feed
    if (!media) {
      const res = await fetch(
        `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/feed`,
        {
          method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ message: params.caption, access_token: params.accessToken }),
        }
      );
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: unknown };
      if (!res.ok || !json.id) throw fromApiError(res.status, json);
      return {
        platformPostId: json.id,
        platformPostUrl: `https://www.facebook.com/${json.id}`,
        publishedAt: new Date(),
      };
    }

    // Photo and video publishing below use Meta's URL-based upload fields.
    // MediaInput.url is optional in the shared connector type, so validate it
    // before constructing form data rather than passing `undefined` through.
    if (!media.url) {
      throw new PublishingError("MEDIA_INVALID", "Facebook requires a public media URL to publish this file.");
    }
    const mediaUrl = media.url;
    const isVideo = media.mimeType.startsWith("video/");

    // Photo post (single image)
    if (!isVideo) {
      const res = await fetch(
        `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/photos`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            url: mediaUrl,
            caption: caption ?? "",
            access_token: params.accessToken,
          }),
        }
      );
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: unknown };
      if (!res.ok || !json.id) throw fromApiError(res.status, json);
      return {
        platformPostId: json.id,
        platformPostUrl: `https://www.facebook.com/${json.id}`,
        publishedAt: new Date(),
      };
    }

    // Video post
    const res = await fetch(
      `${GRAPH_BASE}/${API_VERSION}/${params.accountId}/videos`,
      {
        method: "POST",
        body: await (async () => {
          const form = new FormData();
          form.set("file_url", mediaUrl);
          form.set("description", caption ?? "");
          form.set("access_token", params.accessToken);
          if (params.thumbnail?.url) {
            const thumb = await fetch(params.thumbnail.url);
            if (!thumb.ok) throw new PublishingError("MEDIA_INVALID", "Could not read the uploaded Facebook thumbnail.");
            form.set("thumb", new Blob([await thumb.arrayBuffer()], { type: params.thumbnail.mimeType }), params.thumbnail.fileName);
          }
          return form;
        })(),
      }
    );
    const json = (await res.json().catch(() => ({}))) as { id?: string; error?: unknown };
    if (!res.ok || !json.id) throw fromApiError(res.status, json);
    return {
      platformPostId: json.id,
      platformPostUrl: `https://www.facebook.com/${json.id}`,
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
      throw new PublishingError("NETWORK", "Facebook's comment result is uncertain; it will not be repeated automatically.", true);
    }
    const json = await response.json().catch(() => ({})) as { id?: string; error?: unknown };
    if (!response.ok) throw fromApiError(response.status, json);
    if (!json.id) throw new PublishingError("NETWORK", "Facebook accepted the comment request but returned no comment ID; verify it before retrying.", true);
    return { externalCommentId: json.id };
  }

  validateMedia(media: MediaInput[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    for (const m of media) {
      if (!m.mimeType.startsWith("image/") && !m.mimeType.startsWith("video/")) {
        errors.push("Facebook only supports image or video files.");
        continue;
      }
      if (m.mimeType.startsWith("image/") && m.fileSize > 10 * 1024 * 1024) {
        errors.push("Facebook photos must be under 10MB.");
      }
      if (m.mimeType.startsWith("video/") && m.fileSize > 1024 * 1024 * 1024) {
        errors.push("Facebook videos must be under 1GB.");
      }
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
