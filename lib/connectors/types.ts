export type PlatformName = "instagram" | "facebook" | "threads" | "tiktok" | "youtube" | "linkedin";

export type MediaType = "image" | "video" | "carousel" | "text_only";

export type PlatformConnectionStatus = "active" | "expired" | "revoked" | "error";

export type PublishTargetStatus = "pending" | "queued" | "claimed" | "uploading" | "publishing" | "published" | "commenting" | "done" | "failed" | "unknown" | "needs_reauth";

export type PostStatus = "draft" | "scheduled" | "publishing" | "published" | "partially_failed" | "failed";

export interface TokenResponse {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  scopes?: string[];
}

export interface MediaInput {
  buffer?: Buffer;
  url?: string;
  mimeType: string;
  fileName: string;
  fileSize: number;
}

export interface AccountInfo {
  id: string;
  name: string;
  avatarUrl?: string | null;
  /** Account-scoped token (for example, a Meta Page token). */
  accessToken?: string;
  /** Account token expiry; omitted for non-expiring Page tokens. */
  expiresAt?: Date;
}

export interface TikTokCreatorInfo {
  privacyLevelOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number | null;
}

export interface TikTokPublishOptions {
  privacyLevel: string;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  consent: true;
  videoDurationSeconds?: number;
  videoCoverTimestampMs?: number;
}

export type YouTubePrivacy = "public" | "unlisted" | "private";

export interface YouTubePublishOptions {
  /** Video title (max 100 chars). Falls back to the caption's first line. */
  title?: string;
  privacy?: YouTubePrivacy;
}

export interface PlatformPublishOptions {
  instagram?: { thumbnailOffsetMs?: number };
  facebook?: { thumbnailUrl?: string };
  tiktok?: TikTokPublishOptions;
  youtube?: YouTubePublishOptions & { thumbnailUrl?: string };
  linkedin?: { thumbnailUrl?: string };
}

export interface PublishParams {
  accessToken: string;
  caption: string;
  media?: MediaInput[];
  thumbnail?: MediaInput;
  accountId: string;
  options?: PlatformPublishOptions;
}

export interface PublishResult {
  platformPostId: string;
  platformPostUrl?: string;
  publishedAt: Date;
  /** True when the platform accepted the upload but is still processing it. */
  processing?: boolean;
}

export interface PlatformPublishStatus {
  status: "processing" | "published" | "failed";
  platformPostId?: string;
  platformPostUrl?: string;
  errorMessage?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface PlatformConnector {
  platform: PlatformName;
  getAuthUrl(state: string, codeChallenge?: string): string;
  exchangeCodeForToken(code: string, codeVerifier?: string): Promise<TokenResponse>;
  refreshToken(refreshToken: string): Promise<TokenResponse>;
  publish(params: PublishParams): Promise<PublishResult>;
  comment?(params: { accessToken: string; accountId: string; externalPostId: string; text: string }): Promise<{ externalCommentId: string }>;
  validateMedia(media: MediaInput[]): ValidationResult;
  fetchAccountInfo?(accessToken: string): Promise<AccountInfo>;
  fetchCreatorInfo?(accessToken: string): Promise<TikTokCreatorInfo>;
  getPublishStatus?(accessToken: string, publishId: string): Promise<PlatformPublishStatus>;
}
