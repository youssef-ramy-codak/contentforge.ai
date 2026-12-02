import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createClient } from "@/lib/supabase/server";
import { jsonOk, jsonError } from "@/lib/api/response";
import { createServiceClient } from "@/lib/supabase/admin";
import type { PlatformName, PlatformPublishOptions } from "@/lib/connectors/types";
import { guessMimeType } from "@/lib/connectors/media";
import { kickImmediateJobs } from "@/lib/publishing/kick";

export const maxDuration = 60;

const VALID_PLATFORMS: PlatformName[] = [
  "instagram",
  "facebook",
  "threads",
  "tiktok",
  "youtube",
  "linkedin",
];

const CAPTION_LIMITS: Record<PlatformName, number> = {
  instagram: 2200,
  facebook: 63206,
  threads: 500,
  tiktok: 2200,
  youtube: 5000,
  linkedin: 3000,
};

type PublishBody = {
  baseCaption?: string;
  firstCommentText?: string;
  customCaptions?: Record<string, string>;
  platforms?: string[];
  scheduledAt?: string | null;
  mediaUrl?: string | null;
  mediaUrls?: string[] | null;
  mediaType?: "image" | "video" | "carousel" | "text_only" | null;
  publishOptions?: PlatformPublishOptions;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const octets = address.split(".").map(Number);
    const [a, b] = octets;
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b! >= 16 && b! <= 31) || (a === 192 && b === 168) || (a === 100 && b! >= 64 && b! <= 127) || a! >= 224;
  }
  const normalized = address.toLowerCase();
  return normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:") || normalized.startsWith("::ffff:127.") || normalized.startsWith("::ffff:10.") || normalized.startsWith("::ffff:192.168.");
}

async function validateMediaUrl(rawUrl: string, userId: string): Promise<boolean> {
  try {
    const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const url = new URL(rawUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || url.hostname.endsWith(".local") || url.hostname.endsWith(".internal")) return false;
    if (/^(?:0|10|127|169\.254|192\.168)\./.test(url.hostname) || /^172\.(?:1[6-9]|2\d|3[01])\./.test(url.hostname)) return false;
    if (configuredUrl) {
      const supabaseUrl = new URL(configuredUrl);
      const prefix = "/storage/v1/object/public/publishing-media/";
      if (url.origin === supabaseUrl.origin && url.pathname.startsWith(prefix)) {
        const objectPath = decodeURIComponent(url.pathname.slice(prefix.length));
        return objectPath.split("/")[0] === userId && objectPath.length > userId.length + 1;
      }
    }
    const records = isIP(url.hostname.replace(/^\[|\]$/g, ""))
      ? [{ address: url.hostname.replace(/^\[|\]$/g, "") }]
      : await lookup(url.hostname, { all: true, verbatim: true });
    return records.length > 0 && records.every((record) => !isPrivateAddress(record.address));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  let body: PublishBody;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) return jsonError("Invalid JSON body", 400);
    body = parsed as PublishBody;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const platformValues = body.platforms;
  if (!Array.isArray(platformValues) || platformValues.length === 0) {
    return jsonError("At least one platform is required", 400);
  }
  if (platformValues.some((platform) => !VALID_PLATFORMS.includes(platform as PlatformName))) {
    return jsonError("One or more selected platforms are not supported", 400);
  }
  const platforms = [...new Set(platformValues as PlatformName[])];
  const baseCaption = typeof body.baseCaption === "string" ? body.baseCaption.trim() : "";
  const firstCommentText = typeof body.firstCommentText === "string"
    ? body.firstCommentText.trim()
    : "";
  if (firstCommentText.length > 10_000) return jsonError("First comment cannot exceed 10,000 characters", 400);
  const customCaptions = isRecord(body.customCaptions) ? body.customCaptions : {};
  const captions = new Map(
    platforms.map((platform) => {
      const custom = customCaptions[platform];
      const override = typeof custom === "string" ? custom.trim() : "";
      const caption = override || baseCaption;
      return [platform, caption] as const;
    })
  );

  for (const platform of platforms) {
    const caption = captions.get(platform) ?? "";
    const captionLength = platform === "threads" ? Buffer.byteLength(caption, "utf8") : caption.length;
    if (captionLength > CAPTION_LIMITS[platform]) {
      return jsonError(`${platform} caption exceeds the ${CAPTION_LIMITS[platform]} character limit`, 400);
    }
  }
  if (platforms.includes("threads") && Buffer.byteLength(firstCommentText, "utf8") > 500) {
    return jsonError("Threads first reply exceeds the 500-byte limit", 400);
  }

  if (body.mediaUrls != null && (!Array.isArray(body.mediaUrls) || body.mediaUrls.some((value) => typeof value !== "string"))) {
    return jsonError("Media URLs must be a list of uploaded files", 400);
  }
  if (body.mediaUrl != null && typeof body.mediaUrl !== "string") {
    return jsonError("Media URL is invalid", 400);
  }
  const mediaUrls = body.mediaUrls?.length
    ? body.mediaUrls
    : body.mediaUrl
      ? [body.mediaUrl]
      : [];
  if (mediaUrls.length > 10) return jsonError("A post can contain at most 10 media files", 400);
  const mediaUrlsSafe = await Promise.all(mediaUrls.map((url) => validateMediaUrl(url, user.id)));
  if (mediaUrlsSafe.some((isSafe) => !isSafe)) {
    return jsonError("Media must be uploaded to your ContentForge publishing storage first", 400);
  }

  const mediaType = body.mediaType ?? (mediaUrls.length ? "image" : "text_only");
  if (!["image", "video", "carousel", "text_only"].includes(mediaType)) {
    return jsonError("Unsupported media type", 400);
  }
  if ((mediaType === "text_only") !== (mediaUrls.length === 0)) {
    return jsonError("Media type does not match the uploaded files", 400);
  }
  if ((mediaType === "carousel") !== (mediaUrls.length > 1)) {
    return jsonError("A carousel must contain between 2 and 10 images", 400);
  }
  if (
    mediaType === "carousel" &&
    mediaUrls.some((url) => !guessMimeType(url).startsWith("image/"))
  ) {
    return jsonError("Carousel posts can contain images only", 400);
  }
  if (
    mediaType === "image" &&
    mediaUrls.some((url) => !guessMimeType(url).startsWith("image/"))
  ) {
    return jsonError("The selected media type does not match the uploaded image", 400);
  }
  if (
    mediaType === "video" &&
    mediaUrls.some((url) => !guessMimeType(url).startsWith("video/"))
  ) {
    return jsonError("The selected media type does not match the uploaded video", 400);
  }
  if (mediaType === "carousel" && platforms.some((platform) => platform !== "instagram" && platform !== "facebook")) {
    return jsonError("Carousel posts are only supported on Instagram and Facebook", 400);
  }
  if (!mediaUrls.length && platforms.some((platform) => platform === "instagram" || platform === "tiktok" || platform === "youtube")) {
    return jsonError("Instagram, TikTok, and YouTube require media", 400);
  }
  if (mediaType === "image" && platforms.some((platform) => platform === "tiktok" || platform === "youtube")) {
    return jsonError("TikTok and YouTube require a video", 400);
  }

  if (!mediaUrls.length) {
    const missingCaption = platforms.find((platform) => !(captions.get(platform) ?? "").trim());
    if (missingCaption) return jsonError(`Add a caption for ${missingCaption} before publishing`, 400);
  }

  let scheduledAt: string | null = null;
  if (body.scheduledAt != null) {
    if (typeof body.scheduledAt !== "string" || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(body.scheduledAt)) {
      return jsonError("Scheduled time must include a timezone", 400);
    }
    const date = new Date(body.scheduledAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() + 60_000) {
      return jsonError("Choose a valid future schedule time", 400);
    }
    scheduledAt = date.toISOString();
  }

  const publishOptions = body.publishOptions ?? {};
  if (platforms.includes("tiktok")) {
    const options = publishOptions.tiktok;
    if (
      !options ||
      typeof options.privacyLevel !== "string" ||
      !options.privacyLevel ||
      typeof options.allowComment !== "boolean" ||
      typeof options.allowDuet !== "boolean" ||
      typeof options.allowStitch !== "boolean" ||
      options.consent !== true ||
      typeof options.videoDurationSeconds !== "number" ||
      !Number.isFinite(options.videoDurationSeconds) ||
      options.videoDurationSeconds <= 0
    ) {
      return jsonError("Choose TikTok privacy settings and confirm consent before publishing", 400);
    }
    if (options.videoCoverTimestampMs != null && (!Number.isInteger(options.videoCoverTimestampMs) || options.videoCoverTimestampMs < 0 || options.videoCoverTimestampMs > options.videoDurationSeconds * 1000)) {
      return jsonError("TikTok cover frame must be within the video duration", 400);
    }
  }

  let youtubeOptions: { title?: string; privacy: "public" | "unlisted" | "private"; thumbnailUrl?: string } | undefined;
  if (platforms.includes("youtube") && isRecord(publishOptions.youtube)) {
    const { title, privacy, thumbnailUrl } = publishOptions.youtube as { title?: unknown; privacy?: unknown; thumbnailUrl?: unknown };
    if (title != null && typeof title !== "string") return jsonError("YouTube title is invalid", 400);
    if (privacy != null && privacy !== "public" && privacy !== "unlisted" && privacy !== "private") {
      return jsonError("YouTube visibility is invalid", 400);
    }
    const cleanTitle = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
    if (cleanTitle.length > 100) return jsonError("YouTube title cannot exceed 100 characters", 400);
    if (thumbnailUrl != null && typeof thumbnailUrl !== "string") return jsonError("YouTube thumbnail URL is invalid", 400);
    youtubeOptions = { ...(cleanTitle ? { title: cleanTitle } : {}), privacy: privacy ?? "private", ...(typeof thumbnailUrl === "string" ? { thumbnailUrl } : {}) };
    if (youtubeOptions.privacy === "public" && process.env.YOUTUBE_PUBLIC_POSTS_CONFIRMED !== "true") {
      return jsonError("Public YouTube posts are locked until the owner confirms the live test.", 409);
    }
  }

  if (publishOptions.instagram?.thumbnailOffsetMs != null && (!Number.isInteger(publishOptions.instagram.thumbnailOffsetMs) || publishOptions.instagram.thumbnailOffsetMs < 0 || publishOptions.instagram.thumbnailOffsetMs > 60_000)) {
    return jsonError("Instagram cover frame must be between 0 and 60 seconds", 400);
  }
  const thumbnailOptions = [publishOptions.facebook, publishOptions.linkedin, publishOptions.youtube]
    .filter((value): value is { thumbnailUrl?: string } => Boolean(value?.thumbnailUrl))
    .map((value) => value.thumbnailUrl!);
  if (thumbnailOptions.length) {
    if (mediaType !== "video") {
      return jsonError("A custom thumbnail can only be used once on a video post", 400);
    }
    if (thumbnailOptions.some((url) => !/^https:\/\//i.test(url) || !["image/jpeg", "image/png"].includes(guessMimeType(url)))) {
      return jsonError("Custom thumbnails must be JPEG or PNG files", 400);
    }
    const safeThumbs = await Promise.all(thumbnailOptions.map((url) => validateMediaUrl(url, user.id)));
    if (safeThumbs.some((safe) => !safe)) return jsonError("Thumbnail must be uploaded to your ContentForge storage first", 400);
    const thumbnailChecks = await Promise.all(thumbnailOptions.map(async (url) => {
      try {
        const response = await fetch(url, { method: "HEAD", redirect: "manual", cache: "no-store" });
        const type = response.headers.get("content-type")?.split(";")[0]?.trim();
        const size = Number(response.headers.get("content-length"));
        return response.ok && response.status < 300 && (type === "image/jpeg" || type === "image/png") && Number.isFinite(size) && size > 0 && size <= 10 * 1024 * 1024;
      } catch { return false; }
    }));
    if (thumbnailChecks.some((valid) => !valid)) return jsonError("Thumbnail must be a JPEG or PNG under 10MB", 400);
    if (!platforms.some((platform) => platform === "facebook" || platform === "linkedin" || platform === "youtube")) {
      return jsonError("The selected platforms do not accept uploaded thumbnails", 400);
    }
  }

  const svc = createServiceClient();
  const { data: connections, error: connError } = await svc
    .from("platform_connections_safe")
    .select("id, platform")
    .eq("user_id", user.id)
    .in("platform", platforms)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (connError) return jsonError("Could not load connected accounts", 500);
  const connectionByPlatform = new Map<string, { id: string; platform: string }>();
  for (const connection of connections ?? []) {
    if (!connectionByPlatform.has(connection.platform)) {
      connectionByPlatform.set(connection.platform, connection);
    }
  }
  const missing = platforms.filter((platform) => !connectionByPlatform.has(platform));
  if (missing.length) {
    return jsonError(`Connect an active ${missing.join(", ")} account before publishing`, 400);
  }

  const storedMediaUrl = mediaUrls.length ? mediaUrls.join(",") : null;
  const { data: post, error: postError } = await svc
    .from("publishing_posts")
    .insert({
      user_id: user.id,
      base_caption: baseCaption || null,
      first_comment_text: firstCommentText,
      media_url: storedMediaUrl,
      media_type: mediaType,
      status: scheduledAt ? "scheduled" : "publishing",
      scheduled_at: scheduledAt,
    })
    .select("id")
    .single();
  if (postError || !post) return jsonError("Failed to create the post", 500);

  const targetRows = platforms.map((platform) => {
    const row: Record<string, unknown> = {
      post_id: post.id,
      connection_id: connectionByPlatform.get(platform)!.id,
      platform,
      custom_caption: captions.get(platform) ?? "",
    };
    // Stored flat per target; process-jobs re-keys it by platform.
    if (platform === "tiktok" && publishOptions.tiktok) {
      row.publish_options = publishOptions.tiktok;
    } else if (platform === "youtube" && youtubeOptions) {
      row.publish_options = youtubeOptions;
    } else if (platform === "instagram" && publishOptions.instagram) {
      row.publish_options = publishOptions.instagram;
    } else if ((platform === "facebook" || platform === "linkedin") && publishOptions[platform]) {
      row.publish_options = publishOptions[platform];
    }
    if ((platform === "facebook" || platform === "linkedin" || platform === "youtube") && isRecord(row.publish_options) && typeof row.publish_options.thumbnailUrl === "string") {
      row.thumbnail_status = "pending";
    }
    return row;
  });
  const { data: targets, error: targetError } = await svc
    .from("post_platform_targets")
    .insert(targetRows)
    .select("id, platform");
  if (targetError || !targets || targets.length === 0) {
    await svc.from("publishing_posts").delete().eq("id", post.id);
    console.error("[publishing] failed to create platform targets", targetError?.message, targetError?.details, targetError?.hint);
    return jsonError(
      targetError?.message ?? "Could not prepare the post for every selected platform",
      500
    );
  }

  const { data: jobs, error: jobsError } = await svc
    .from("publishing_jobs")
    .insert(targets.map((target) => ({
      post_platform_target_id: target.id,
      run_at: scheduledAt ?? new Date().toISOString(),
    })))
    .select("id");
  if (jobsError || !jobs || jobs.length === 0) {
    await svc.from("publishing_posts").delete().eq("id", post.id);
    console.error("[publishing] failed to queue platform targets", jobsError?.message, jobsError?.details, jobsError?.hint);
    return jsonError(
      jobsError?.message ?? "Could not queue the post for every selected platform",
      500
    );
  }

  if (!scheduledAt) kickImmediateJobs(request, jobs.map((job) => job.id));
  return jsonOk({
    postId: post.id,
    status: scheduledAt ? "scheduled" : "queued",
    scheduledAt,
    platforms,
  });
}
