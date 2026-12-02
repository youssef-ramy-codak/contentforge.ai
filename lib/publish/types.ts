export type PublishState =
  | "pending" | "queued" | "claimed" | "uploading" | "publishing"
  | "published" | "commenting" | "done" | "failed" | "unknown" | "needs_reauth";

export interface PublishContext {
  accessToken: string;
  mediaUrl: string;
  caption: string;
  title?: string;
  privacy?: "private" | "unlisted" | "public";
}

export interface UploadProgress {
  sessionUrl: string;
  totalBytes: number;
  mimeType: string;
  nextOffset: number;
}

export type UploadStepResult =
  | { kind: "progress"; progress: UploadProgress }
  | { kind: "published"; externalPostId: string; externalPostUrl: string };

export interface PublishResult {
  externalPostId: string;
  externalPostUrl: string;
  publishedAt: Date;
}

export interface CommentResult {
  externalCommentId: string;
}

export interface Connection {
  id: string;
  platform: string;
  accountId: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}

export interface Publisher {
  publish(ctx: PublishContext, progress: UploadProgress | null): Promise<UploadStepResult>;
  comment(ctx: { accessToken: string; externalPostId: string; text: string }): Promise<CommentResult>;
  refresh(connection: Connection): Promise<Connection>;
}
