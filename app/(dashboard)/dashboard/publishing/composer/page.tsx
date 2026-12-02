"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Check,
  Clock,
  CloudUpload,
  FileVideo,
  Globe,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Link2,
} from "lucide-react";
import { InstagramIcon as Instagram, FacebookIcon as Facebook, YoutubeIcon as Youtube, LinkedinIcon as Linkedin } from "@/components/icons/social";
import { TikTokIcon } from "@/components/icons/tiktok";
import { ThreadsIcon } from "@/components/icons/threads";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PlatformPreview, type PreviewData } from "@/components/app/publishing/platform-previews";
import { cairoLocalTimeToUtc } from "@/lib/publish/time";

type PlatformName = "instagram" | "facebook" | "threads" | "tiktok" | "youtube" | "linkedin";

type PlatformConnection = {
  id: string;
  platform: PlatformName;
  platform_account_name: string | null;
  platform_account_avatar_url: string | null;
  status: string;
  token_expires_at: string | null;
};

type TikTokCreatorInfo = {
  privacyLevelOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number | null;
};

type UploadedMedia = {
  url: string;
  path: string;
  name: string;
  size: number;
  mimeType: string;
  kind: "image" | "video";
  durationSeconds?: number;
};

/**
 * Upload error carrying why it failed:
 * - retryable: transient (network / timeout / 5xx) → safe to retry.
 * - cancelled: the request was deliberately aborted (new file chosen) →
 *   no error toast should be shown.
 */
class UploadError extends Error {
  retryable: boolean;
  cancelled: boolean;

  constructor(message: string, retryable: boolean, cancelled = false) {
    super(message);
    this.name = "UploadError";
    this.retryable = retryable;
    this.cancelled = cancelled;
  }
}

/**
 * Instagram only accepts JPEG, and JPEG is accepted everywhere, so PNG/WebP
 * images are converted before upload instead of blocking platforms. Falls
 * back to the original file if the browser cannot decode or encode it.
 */
async function toJpegIfNeeded(file: File): Promise<File> {
  if (file.type !== "image/png" && file.type !== "image/webp") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff"; // JPEG has no alpha channel
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const PLATFORM_META: Record<
  PlatformName,
  { label: string; icon: React.ElementType; color: string; captionLimit: number }
> = {
  instagram: { label: "Instagram", icon: Instagram, color: "text-pink-500", captionLimit: 2200 },
  facebook: { label: "Facebook", icon: Facebook, color: "text-blue-600", captionLimit: 63206 },
  threads: { label: "Threads", icon: ThreadsIcon, color: "text-foreground", captionLimit: 500 },
  tiktok: { label: "TikTok", icon: TikTokIcon, color: "text-black dark:text-white", captionLimit: 2200 },
  youtube: { label: "YouTube", icon: Youtube, color: "text-red-600", captionLimit: 5000 },
  linkedin: { label: "LinkedIn", icon: Linkedin, color: "text-blue-700", captionLimit: 3000 },
};

/**
 * Per-platform media limits used to warn (not block uploads) and
 * disable a platform when the selected media is incompatible.
 * Limits are split by kind: images vs videos have different caps.
 */
const PLATFORM_MEDIA_RULES: Record<
  PlatformName,
  { allowed: Array<"image" | "video">; maxImageSize: number; maxVideoSize: number; note: string }
> = {
  instagram: { allowed: ["image", "video"], maxImageSize: 8 * 1024 * 1024, maxVideoSize: 100 * 1024 * 1024, note: "Image ≤8MB · Video ≤100MB" },
  facebook: { allowed: ["image", "video"], maxImageSize: 10 * 1024 * 1024, maxVideoSize: 1024 * 1024 * 1024, note: "Photo ≤10MB · Video ≤1GB" },
  threads: { allowed: ["image", "video"], maxImageSize: 8 * 1024 * 1024, maxVideoSize: 1024 * 1024 * 1024, note: "One image or video per post" },
  tiktok: { allowed: ["video"], maxImageSize: 0, maxVideoSize: 1024 * 1024 * 1024, note: "Video only · ≤1GB (MP4)" },
  youtube: { allowed: ["video"], maxImageSize: 0, maxVideoSize: 256 * 1024 * 1024 * 1024, note: "Video only" },
  linkedin: { allowed: ["image", "video"], maxImageSize: 5 * 1024 * 1024, maxVideoSize: 200 * 1024 * 1024, note: "Image ≤5MB · Video ≤200MB" },
};

function isWithinNextMinute(date: Date): boolean {
  return date.getTime() <= Date.now() + 60_000;
}

export default function ComposerPage() {
  const { locale } = useI18n();
  const t = React.useCallback((ar: string, en: string) => (locale === "ar" ? ar : en), [locale]);

  const [caption, setCaption] = React.useState("");
  const [selectedPlatforms, setSelectedPlatforms] = React.useState<PlatformName[]>([]);
  const [connections, setConnections] = React.useState<PlatformConnection[]>([]);
  const [customCaptions, setCustomCaptions] = React.useState<Record<string, string>>({});
  const [publishing, setPublishing] = React.useState(false);
  const [showSchedule, setShowSchedule] = React.useState(false);
  const [scheduleDate, setScheduleDate] = React.useState("");
  const [scheduleTime, setScheduleTime] = React.useState("");
  const [tiktokCreatorInfoState, setTiktokCreatorInfoState] = React.useState<{
    connectionId: string;
    creatorInfo: TikTokCreatorInfo | null;
  } | null>(null);
  const [tiktokPrivacyLevel, setTiktokPrivacyLevel] = React.useState("");
  const [tiktokAllowComment, setTiktokAllowComment] = React.useState(false);
  const [tiktokAllowDuet, setTiktokAllowDuet] = React.useState(false);
  const [tiktokAllowStitch, setTiktokAllowStitch] = React.useState(false);
  const [tiktokConsent, setTiktokConsent] = React.useState(false);
  const [youtubeTitle, setYoutubeTitle] = React.useState("");
  const [youtubePrivacy, setYoutubePrivacy] = React.useState<"public" | "unlisted" | "private">("private");
  const [firstCommentText, setFirstCommentText] = React.useState("");

  // Upload state (carousel = multiple images, or a single image/video)
  const [media, setMedia] = React.useState<UploadedMedia[]>([]);
  const [thumbnail, setThumbnail] = React.useState<UploadedMedia | null>(null);
  const [thumbnailOffsetSeconds, setThumbnailOffsetSeconds] = React.useState(1);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [dragOver, setDragOver] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const thumbnailInputRef = React.useRef<HTMLInputElement>(null);
  // Track the in-flight XHR so a new selection aborts the old one and the
  // upload is cancelled if the user leaves the page (no silent hangs).
  const activeUploadRef = React.useRef<XMLHttpRequest | null>(null);
  // Re-entry guard: prevents two upload batches running at once (a plain
  // state check fails for rapid double-fire because both handlers share the
  // same render closure where `uploading` is still false).
  const uploadBusyRef = React.useRef(false);

  // Cancel any in-flight upload when the component unmounts.
  React.useEffect(() => {
    return () => activeUploadRef.current?.abort();
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/publishing/connections");
        if (!res.ok) return;
        const json = (await res.json()) as { connections: PlatformConnection[] };
        if (!cancelled) setConnections(json.connections ?? []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCaption = (platform: PlatformName) => customCaptions[platform]?.trim() || caption;
  const connectionFor = (platform: PlatformName) =>
    connections.find((c) => c.platform === platform && c.status === "active") ??
    connections.find((c) => c.platform === platform);
  const tiktokSelected = selectedPlatforms.includes("tiktok");
  const tiktokConnection = connectionFor("tiktok");
  const currentTikTokSettings =
    tiktokConnection?.id === tiktokCreatorInfoState?.connectionId ? tiktokCreatorInfoState : null;
  const tiktokCreatorInfo = currentTikTokSettings?.creatorInfo ?? null;
  const tiktokSettingsLoading = Boolean(
    tiktokSelected && tiktokConnection && !currentTikTokSettings
  );

  React.useEffect(() => {
    if (!tiktokSelected || !tiktokConnection) {
      return;
    }

    let cancelled = false;
    const connectionId = tiktokConnection.id;
    void (async () => {
      try {
        const res = await fetch(`/api/publishing/connections/${connectionId}/creator-info`);
        const json = (await res.json()) as { creatorInfo?: TikTokCreatorInfo; error?: string };
        if (!res.ok || !json.creatorInfo) throw new Error(json.error ?? "Could not load TikTok settings");
        if (!cancelled) setTiktokCreatorInfoState({ connectionId, creatorInfo: json.creatorInfo });
      } catch (error) {
        if (!cancelled) {
          setTiktokCreatorInfoState({ connectionId, creatorInfo: null });
          toast.error(error instanceof Error ? error.message : t("تعذر تحميل إعدادات TikTok", "Could not load TikTok settings"));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t, tiktokSelected, tiktokConnection]);

  const mediaKind = (mime: string): "image" | "video" =>
    mime.startsWith("video/") ? "video" : "image";

  /** Classify an XHR failure into a user-friendly message + retry decision.
   *  4xx (bad request / auth / permission) → permanent, no retry.
   *  5xx / unknown → transient, safe to retry. */
  function storageErrorFromStatus(xhr: XMLHttpRequest): { message: string; retryable: boolean } {
    const status = xhr.status;
    let serverMsg = "";
    try {
      const body = JSON.parse(xhr.responseText) as { error?: string; message?: string };
      serverMsg = body.error ?? body.message ?? "";
    } catch {
      /* keep generic message */
    }
    if (status === 413) {
      return {
        message: t(
          "الملف أكبر من الحد المسموح في التخزين. قلّل حجم الفيديو أو اضغطه ثم حاول مجدداً",
          "The file is larger than the storage limit. Compress the video and try again"
        ),
        retryable: false,
      };
    }
    if (status >= 400 && status < 500) {
      if (status === 401 || status === 403) {
        return {
          message: t(
            "تم رفض إذن الرفع — سجّل الدخول من جديد ثم حاول",
            "Upload permission denied — please sign in again and retry"
          ),
          retryable: false,
        };
      }
      return { message: serverMsg || `HTTP ${status}`, retryable: false };
    }
    return { message: serverMsg || `HTTP ${status}`, retryable: true };
  }

  const isCarousel = media.length > 1;
  const primaryMedia = media[0] ?? null;

  /** Returns the reason a platform is disabled given the current media, or null. */
  function mediaBlockReason(platform: PlatformName): string | null {
    if (media.length === 0) {
      if (platform === "instagram" || platform === "tiktok" || platform === "youtube") {
        return t(
          `${PLATFORM_META[platform].label} يتطلب ملفاً مرئياً`,
          `${PLATFORM_META[platform].label} requires an image or video`
        );
      }
      return null;
    }
    const rules = PLATFORM_MEDIA_RULES[platform];
    // Carousel (multiple images): only Instagram/Facebook accept multi-image posts
    if (isCarousel) {
      if (platform !== "instagram" && platform !== "facebook") {
        return t(
          `${PLATFORM_META[platform].label} لا يدعم منشورات الصور المتعددة (carousel)`,
          `${PLATFORM_META[platform].label} doesn't support carousel posts`
        );
      }
      if (platform === "instagram" && media.some((item) => item.mimeType !== "image/jpeg")) {
        return t("منشورات Instagram المتعددة تتطلب صور JPEG", "Instagram carousels require JPEG images");
      }
      // Still enforce per-image size limits (carousel = images only)
      const oversized = media.some((m) => m.size > rules.maxImageSize);
      if (oversized) {
        return t(
          `أحد الصور يتجاوز حد ${PLATFORM_META[platform].label} (${Math.round(rules.maxImageSize / 1024 / 1024)}MB)`,
          `An image exceeds ${PLATFORM_META[platform].label}'s limit (${Math.round(rules.maxImageSize / 1024 / 1024)}MB)`
        );
      }
      return null;
    }
    const kind = primaryMedia!.kind;
    if (!rules.allowed.includes(kind)) {
      return t(
        `${PLATFORM_META[platform].label} لا يدعم ${kind === "video" ? "الفيديو" : "الصور"}`,
        `${PLATFORM_META[platform].label} doesn't support ${kind === "video" ? "videos" : "images"}`
      );
    }
    if (
      platform === "tiktok" &&
      !["video/mp4", "video/quicktime", "video/webm"].includes(primaryMedia!.mimeType)
    ) {
      return t("TikTok يدعم فيديو MP4 أو MOV أو WebM فقط", "TikTok supports MP4, MOV, or WebM videos only");
    }
    if (platform === "tiktok" && tiktokCreatorInfo?.maxVideoPostDurationSec) {
      if (primaryMedia!.durationSeconds == null) {
        return t("تعذر قراءة مدة الفيديو للتحقق من حد TikTok", "Could not read the video duration to check TikTok's limit");
      }
      if (primaryMedia!.durationSeconds > tiktokCreatorInfo.maxVideoPostDurationSec) {
        return t(
          `الفيديو أطول من حد TikTok (${tiktokCreatorInfo.maxVideoPostDurationSec} ثانية)`,
          `Video exceeds TikTok's ${tiktokCreatorInfo.maxVideoPostDurationSec}-second limit`
        );
      }
    }
    if (platform === "instagram") {
      const supported = kind === "image"
        ? primaryMedia!.mimeType === "image/jpeg"
        : ["video/mp4", "video/quicktime"].includes(primaryMedia!.mimeType);
      if (!supported) {
        return kind === "image"
          ? t("Instagram يتطلب صور JPEG", "Instagram requires JPEG images")
          : t("Instagram يدعم فيديو MP4 أو MOV فقط", "Instagram supports MP4 or MOV videos only");
      }
    }
    if (platform === "threads") {
      const supported = kind === "image"
        ? ["image/jpeg", "image/png"].includes(primaryMedia!.mimeType)
        : ["video/mp4", "video/quicktime"].includes(primaryMedia!.mimeType);
      if (!supported) {
        return kind === "image"
          ? t("Threads يدعم صور JPEG أو PNG فقط", "Threads supports JPEG or PNG images only")
          : t("Threads يدعم فيديو MP4 أو MOV فقط", "Threads supports MP4 or MOV videos only");
      }
      if (kind === "video" && (primaryMedia!.durationSeconds == null || primaryMedia!.durationSeconds > 300)) {
        return t("مدة فيديو Threads يجب ألا تتجاوز 5 دقائق", "Threads videos must be 5 minutes or shorter");
      }
    }
    const limit = kind === "video" ? rules.maxVideoSize : rules.maxImageSize;
    if (limit > 0 && primaryMedia!.size > limit) {
      return t(
        `الملف يتجاوز حد ${PLATFORM_META[platform].label} (${Math.round(limit / 1024 / 1024)}MB)`,
        `File exceeds ${PLATFORM_META[platform].label}'s limit (${Math.round(limit / 1024 / 1024)}MB)`
      );
    }
    return null;
  }

  async function startOAuth(platform: PlatformName) {
    try {
      const res = await fetch("/api/publishing/connect/" + platform);
      const json = (await res.json()) as { url?: string; error?: string };
      if (json.url) {
        window.location.assign(json.url);
      } else {
        toast.error(json.error ?? "Failed to start connection");
      }
    } catch {
      toast.error("Failed to start connection");
    }
  }

  /** Real upload to Supabase Storage with XHR progress events (not simulated). */
  async function uploadToStorage(file: File, durationSeconds?: number): Promise<UploadedMedia> {
    const supabase = createClient();
    // Must use the USER's session token, NOT the anon key: the storage RLS
    // policy `publishing_media_insert_own` only allows the `authenticated`
    // role, so an anon-key request is rejected 403 on EVERY attempt.
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError || !session?.user || !session.access_token) {
      throw new UploadError(t("يجب تسجيل الدخول أولاً", "You must be signed in"), false);
    }
    const user = session.user;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) throw new UploadError(t("التخزين غير مهيأ", "Storage is not configured"), false);

    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${user.id}/${window.crypto.randomUUID()}-${safeName}`;

    // Never run two uploads at once: cancel the previous in-flight request.
    activeUploadRef.current?.abort();

    return new Promise<UploadedMedia>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      activeUploadRef.current = xhr;

      xhr.open("POST", `${url}/storage/v1/object/publishing-media/${path}`);
      xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
      xhr.setRequestHeader("apikey", anon);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.setRequestHeader("x-upsert", "true");

      // Hard timeout so a stalled connection can never hang the UI forever.
      // Floor 2 minutes; then ~2s per MB (a 1GB video gets ~35 min).
      xhr.timeout = Math.max(120_000, Math.ceil(file.size / (1024 * 1024)) * 2_000);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({
            url: `${url}/storage/v1/object/public/publishing-media/${path}`,
            path,
            name: file.name,
            size: file.size,
            mimeType: file.type || "application/octet-stream",
            kind: mediaKind(file.type || "image/jpeg"),
            durationSeconds,
          });
        } else {
          const { message, retryable } = storageErrorFromStatus(xhr);
          reject(new UploadError(message, retryable));
        }
      };
      xhr.onerror = () =>
        reject(
          new UploadError(t("فشل الاتصال بالشبكة أثناء الرفع", "Network error during upload"), true)
        );
      xhr.ontimeout = () =>
        reject(
          new UploadError(t("انتهت مهلة الرفع — حاول مجدداً", "Upload timed out — please retry"), true)
        );
      xhr.onabort = () =>
        reject(new UploadError(t("تم إلغاء الرفع", "Upload cancelled"), false, true));
      xhr.send(file);
    });
  }

  /** Upload with automatic retry — but ONLY for transient failures
   *  (network / timeout / server 5xx). Permanent errors (4xx like the 403
   *  permission denial) fail immediately with a clear message instead of
   *  silently re-uploading the same file 3 times. */
  async function uploadWithRetry(file: File, durationSeconds?: number): Promise<UploadedMedia> {
    const MAX_ATTEMPTS = 3;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        return await uploadToStorage(file, durationSeconds);
      } catch (err) {
        const retryable = err instanceof UploadError ? err.retryable : false;
        if (!retryable || attempt >= MAX_ATTEMPTS - 1) throw err;
        // Reset the bar so a retry reads clearly instead of jumping backwards.
        setUploadProgress(0);
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
    // Unreachable: the final attempt always throws. Kept for type safety.
    throw new UploadError(t("فشل الرفع", "Upload failed"), false);
  }

  async function onFilesSelected(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;

    // Re-entry guard: never run two upload batches concurrently. The flag is
    // armed ONLY after validation passes (all validation returns are early,
    // so arming earlier would leave it stuck true after a bad selection).
    if (uploadBusyRef.current) {
      toast.info(t("جاري رفع ملف آخر — انتظر قليلاً", "Another upload is in progress — please wait"));
      return;
    }

    // Carousel: multiple images → add all. Video or single image → replace.
    const allImages = list.every((f) => f.type.startsWith("image/"));
    if (list.length > 1 && !allImages) {
      toast.error(t("لا يمكن خلط صور وفيديو في نفس المنشور", "Cannot mix images and video in one post"));
      return;
    }
    if (allImages && (list.length > 10 || (list.length === 1 && media.length >= 10))) {
      toast.error(t("الحد الأقصى للمنشور المتعدد 10 صور", "A carousel can contain at most 10 images"));
      return;
    }

    const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska"];

    for (const file of list) {
      if (!IMAGE_TYPES.includes(file.type) && !VIDEO_TYPES.includes(file.type)) {
        toast.error(t("صيغة غير مدعومة. استخدم JPG/PNG للصور أو MP4 للفيديو", "Unsupported format. Use JPG/PNG images or MP4 video."));
        return;
      }
      if (file.type.startsWith("video/") && file.size > 1024 * 1024 * 1024) {
        toast.error(t("الفيديو يتجاوز 1GB", "Video exceeds 1GB"));
        return;
      }
    }

    // All validation passed — arm the guard, then upload.
    uploadBusyRef.current = true;
    setUploading(true);
    setUploadProgress(0);
    const completedUploads: UploadedMedia[] = [];
    try {
      const durations = await Promise.all(list.map(async (file) => {
        if (!file.type.startsWith("video/")) return undefined;
        const previewUrl = URL.createObjectURL(file);
        const video = document.createElement("video");
        video.preload = "metadata";
        try {
          const duration = await new Promise<number | undefined>((resolve) => {
            const timeoutId = window.setTimeout(() => resolve(undefined), 10_000);
            video.onloadedmetadata = () => {
              window.clearTimeout(timeoutId);
              resolve(Number.isFinite(video.duration) ? video.duration : undefined);
            };
            video.onerror = () => {
              window.clearTimeout(timeoutId);
              resolve(undefined);
            };
            video.src = previewUrl;
          });
          return duration;
        } finally {
          URL.revokeObjectURL(previewUrl);
        }
      }));
      const overTikTokLimit = list.some((file, index) =>
        file.type.startsWith("video/") &&
        tiktokSelected &&
        tiktokCreatorInfo?.maxVideoPostDurationSec != null &&
        durations[index] != null &&
        durations[index]! > tiktokCreatorInfo.maxVideoPostDurationSec!
      );
      if (overTikTokLimit) {
        toast.error(t(
          `الفيديو أطول من حد TikTok (${tiktokCreatorInfo!.maxVideoPostDurationSec} ثانية)`,
          `Video exceeds TikTok's ${tiktokCreatorInfo!.maxVideoPostDurationSec}-second limit`
        ));
        return;
      }
      for (const [index, original] of list.entries()) {
        const file = await toJpegIfNeeded(original);
        completedUploads.push(await uploadWithRetry(file, durations[index]));
      }
      // A video and a carousel each stand alone. Remove replaced uploads from
      // Storage so the user's media library does not fill with abandoned files.
      const replacesExisting = list.length > 1 || list[0]!.type.startsWith("video/") || media.some((item) => item.kind === "video");
      if (replacesExisting) {
        if (media.length) await removeStoredMedia(media);
        if (thumbnail) {
          await removeStoredMedia([thumbnail]);
          setThumbnail(null);
        }
        setMedia(completedUploads);
      } else {
        setMedia((prev) => [...prev, ...completedUploads]);
      }
      toast.success(t("تم رفع الملف", "Media uploaded"));
    } catch (err) {
      // Remove files that completed before a later file in the same batch failed.
      if (completedUploads.length) await removeStoredMedia(completedUploads);
      // Deliberate cancels (choosing a new file mid-upload) are not errors.
      if (!(err instanceof UploadError && err.cancelled)) {
        toast.error(err instanceof Error ? err.message : t("فشل الرفع", "Upload failed"));
      }
    } finally {
      uploadBusyRef.current = false;
      setUploading(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    void onFilesSelected(e.dataTransfer.files);
  }

  async function removeStoredMedia(items: UploadedMedia[]) {
    const paths = items.map((item) => item.path).filter(Boolean);
    if (!paths.length) return;
    const supabase = createClient();
    const { error } = await supabase.storage.from("publishing-media").remove(paths);
    if (error) {
      toast.error(t("تعذر حذف الملف من التخزين؛ أزلناه من المنشور فقط.", "Could not delete the file from storage; it was removed from this post only."));
    }
  }

  async function removeMediaAt(index: number) {
    const item = media[index];
    if (!item) return;
    setMedia((current) => current.filter((_, currentIndex) => currentIndex !== index));
    await removeStoredMedia([item]);
    if (item.kind === "video" && thumbnail) {
      setThumbnail(null);
      await removeStoredMedia([thumbnail]);
    }
  }

  async function clearMedia() {
    const previousMedia = media;
    setMedia([]);
    await removeStoredMedia(previousMedia);
    if (thumbnail) {
      setThumbnail(null);
      await removeStoredMedia([thumbnail]);
    }
  }

  async function onThumbnailSelected(file?: File) {
    if (!file) return;
    if (!primaryMedia || primaryMedia.kind !== "video") {
      toast.error(t("أضف فيديو أولاً", "Add a video first"));
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      toast.error(t("الصورة المصغّرة يجب أن تكون JPG أو PNG وأقل من 10MB", "Thumbnail must be JPG or PNG and under 10MB"));
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    try {
      const next = await uploadWithRetry(file);
      if (thumbnail) await removeStoredMedia([thumbnail]);
      setThumbnail(next);
      toast.success(t("تم رفع الصورة المصغّرة", "Thumbnail uploaded"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("فشل رفع الصورة المصغّرة", "Thumbnail upload failed"));
    } finally {
      setUploading(false);
    }
  }

  const togglePlatform = (platform: PlatformName) => {
    const isSelected = selectedPlatforms.includes(platform);
    if (platform === "tiktok" && isSelected) {
      setTiktokPrivacyLevel("");
      setTiktokAllowComment(false);
      setTiktokAllowDuet(false);
      setTiktokAllowStitch(false);
      setTiktokConsent(false);
    }
    setSelectedPlatforms((prev) =>
      isSelected ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  // Platforms that are actually publishable (media-compatible + selected)
  const publishable = selectedPlatforms.filter((p) => !mediaBlockReason(p));

  async function onPublish() {
    // Never publish to a platform the current media is incompatible with
    if (publishable.length === 0) {
      toast.error(t("لا توجد منصة متوافقة مع الميديا الحالية", "No platform is compatible with the current media"));
      return;
    }
    if (!media.length && publishable.some((platform) => !visibleCaption(platform).trim())) {
      toast.error(t("أضف كابشن أو ميديا", "Add a caption or media"));
      return;
    }
    if (publishable.some((platform) => {
      const caption = visibleCaption(platform);
      const length = platform === "threads" ? new TextEncoder().encode(caption).length : caption.length;
      return length > PLATFORM_META[platform].captionLimit;
    })) {
      toast.error(t("أحد الكابشنات يتجاوز الحد المسموح للمنصة", "One of the captions exceeds that platform's limit"));
      return;
    }

    let scheduledAt: string | null = null;
    if (showSchedule) {
      if (!scheduleDate || !scheduleTime) {
        toast.error(t("اختر التاريخ والوقت للجدولة", "Choose a date and time to schedule the post"));
        return;
      }
      const localSchedule = cairoLocalTimeToUtc(`${scheduleDate}T${scheduleTime}`);
      if (!localSchedule || isWithinNextMinute(localSchedule)) {
        toast.error(t("الوقت غير صالح في توقيت القاهرة أو ليس في المستقبل", "Choose a valid future Cairo time"));
        return;
      }
      scheduledAt = localSchedule.toISOString();
    }

    if (publishable.includes("tiktok")) {
      if (tiktokSettingsLoading || !tiktokCreatorInfo) {
        toast.error(t("انتظر تحميل إعدادات TikTok ثم حاول مجدداً", "Wait for TikTok settings to load, then try again"));
        return;
      }
      if (!tiktokPrivacyLevel) {
        toast.error(t("اختر مستوى خصوصية منشور TikTok", "Choose a TikTok post privacy level"));
        return;
      }
      if (!tiktokConsent) {
        toast.error(t("أكد موافقتك على إرسال الفيديو إلى TikTok", "Confirm that you consent to sending this video to TikTok"));
        return;
      }
    }

    setPublishing(true);
    try {
      const res = await fetch("/api/publishing/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseCaption: caption,
          firstCommentText,
          customCaptions,
          platforms: publishable,
          scheduledAt,
          publishOptions: {
            ...(publishable.includes("tiktok")
              ? {
                  tiktok: {
                    privacyLevel: tiktokPrivacyLevel,
                    allowComment: tiktokAllowComment,
                    allowDuet: tiktokAllowDuet,
                    allowStitch: tiktokAllowStitch,
                    consent: tiktokConsent,
                    videoDurationSeconds: primaryMedia?.durationSeconds,
                    videoCoverTimestampMs: primaryMedia?.kind === "video" ? thumbnailOffsetSeconds * 1000 : undefined,
                  },
                }
              : {}),
            ...(primaryMedia?.kind === "video" && publishable.includes("instagram")
              ? { instagram: { thumbnailOffsetMs: thumbnailOffsetSeconds * 1000 } }
              : {}),
            ...(thumbnail && primaryMedia?.kind === "video"
              ? {
                  ...(publishable.includes("facebook") ? { facebook: { thumbnailUrl: thumbnail.url } } : {}),
                  ...(publishable.includes("linkedin") ? { linkedin: { thumbnailUrl: thumbnail.url } } : {}),
                  ...(publishable.includes("youtube") ? { youtube: { title: youtubeTitle.trim(), privacy: youtubePrivacy, thumbnailUrl: thumbnail.url } } : {}),
                }
              : {}),
            ...(publishable.includes("youtube")
              ? { youtube: { title: youtubeTitle.trim(), privacy: youtubePrivacy } }
              : {}),
          },
          mediaUrl: primaryMedia?.url ?? null,
          mediaUrls: media.map((m) => m.url),
          mediaType: isCarousel
            ? "carousel"
            : primaryMedia
              ? primaryMedia.kind === "video"
                ? "video"
                : "image"
              : "text_only",
        }),
      });
      const json = (await res.json()) as { error?: string; postId?: string; status?: string };
      if (!res.ok) {
        toast.error(json.error ?? t("فشل النشر", "Publishing failed"));
        return;
      }
      toast.success(showSchedule
        ? t("تمت الجدولة بنجاح", "Post scheduled successfully")
        : t("تمت إضافة المنشور لطابور النشر؛ تابع حالته من السجل", "Post added to the publishing queue. Track its status in History."));
      setCaption("");
      setFirstCommentText("");
      setSelectedPlatforms([]);
      setCustomCaptions({});
      setMedia([]);
      setThumbnail(null);
      setShowSchedule(false);
      setTiktokPrivacyLevel("");
      setTiktokAllowComment(false);
      setTiktokAllowDuet(false);
      setTiktokAllowStitch(false);
      setTiktokConsent(false);
      setYoutubeTitle("");
      setYoutubePrivacy("private");
    } catch {
      toast.error(t("فشل النشر", "Publishing failed"));
    } finally {
      setPublishing(false);
    }
  }

  const previewData = (platform: PlatformName): PreviewData => {
    const conn = connectionFor(platform);
    return {
      caption: visibleCaption(platform),
      ...(platform === "youtube"
        ? { title: youtubeTitle.trim() || visibleCaption(platform).split(/\r?\n/, 1)[0]?.slice(0, 100) || "" }
        : {}),
      mediaUrl: primaryMedia?.url ?? null,
      mediaType: isCarousel
        ? "carousel"
        : primaryMedia
          ? primaryMedia.kind === "video"
            ? "video"
            : "image"
          : "text_only",
      accountName: conn?.platform_account_name ?? "",
      accountAvatar: conn?.platform_account_avatar_url ?? null,
      locale,
    };
  };

  const timezone = "Africa/Cairo";
  const cairoNow = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date()).map((part) => [part.type, part.value])
  );
  const scheduleDateMin = `${cairoNow.year}-${cairoNow.month}-${cairoNow.day}`;
  const scheduleTimeMin = `${cairoNow.hour}:${cairoNow.minute}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--primary)_20%,transparent),transparent_60%)]"
        />
        <div className="relative z-10">
          <p className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            {t("استوديو النشر", "Publishing Studio")}
          </p>
          <h1 className="mt-2 text-[1.75rem] font-bold tracking-tight sm:text-[2.2rem]">
            {t("جهّز منشورك للنشر", "Prepare your post")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t(
              "اختَر حساباتك، جهّز وصفاً مناسباً، راجع المعاينة، ثم انشر أو جدْول بوضوح.",
              "Choose your accounts, tailor the description, review each preview, then publish or schedule with confidence."
            )}
          </p>
        </div>
      </div>

      <ol aria-label={t("خطوات تجهيز المنشور", "Post preparation steps")} className="grid gap-3 sm:grid-cols-3">
        {([
          { icon: Globe, title: t("وجهات النشر", "Destinations"), detail: selectedPlatforms.length ? t(`${selectedPlatforms.length} منصات محددة`, `${selectedPlatforms.length} selected`) : t("اختر حساباتك", "Choose accounts"), complete: publishable.length > 0 },
          { icon: ImagePlus, title: t("المحتوى", "Content"), detail: media.length ? t(`${media.length} ملفات مضافة`, `${media.length} media items`) : caption.trim() ? t("الوصف جاهز", "Description added") : t("أضف وصفاً أو ميديا", "Add a description or media"), complete: Boolean(media.length || caption.trim()) },
          { icon: Clock, title: t("موعد النشر", "Timing"), detail: showSchedule ? t("حدد الوقت أدناه", "Set the time below") : t("انشر الآن أو اختر موعداً", "Publish now or schedule"), complete: Boolean(scheduleDate && scheduleTime) },
        ]).map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border/70 bg-card/70 px-4 py-3">
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", step.complete ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                <Icon aria-hidden="true" className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold">{index + 1}. {step.title}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{step.detail}</span>
              </span>
              {step.complete && <Check aria-label={t("مكتمل", "Complete")} className="h-4 w-4 shrink-0 text-primary" />}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {/* Upload zone */}
          <div className="rounded-3xl border border-border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">
              {t("الميديا", "Media")}
              <span className="ml-2 text-[0.65rem] font-normal text-muted-foreground">
                {t("صورة، فيديو، أو عدة صور (كاروسيل)", "Single image, video, or multiple images (carousel)")}
              </span>
            </h2>

            {media.length === 0 ? (
              <div
                role="button"
                tabIndex={0}
                aria-label={t("اختر صوراً أو فيديو للرفع", "Choose images or video to upload")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex min-h-[160px] cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-8 text-center outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                  dragOver
                    ? "border-primary bg-primary/10 shadow-inner"
                    : "border-border/70 hover:border-primary/50 hover:bg-accent/40 hover:shadow-sm"
                )}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                    <p className="mt-2 text-sm font-bold tracking-tight">
                      {t("جاري الرفع…", "Uploading…")} <span className="text-primary">{uploadProgress}%</span>
                    </p>
                    <div className="mt-1 h-2 w-full max-w-[240px] overflow-hidden rounded-full bg-muted/60 shadow-inner">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm transition-transform group-hover:scale-110">
                      <CloudUpload className="h-8 w-8" />
                    </div>
                    <div>
                      <p className="text-base font-bold tracking-tight">
                        {t("اسحب الملف هنا أو اضغط للاختيار", "Drag & drop a file here, or click to browse")}
                      </p>
                    <p className="mt-1 text-xs text-muted-foreground font-medium">
                        {t("صور JPG/PNG/WebP أو فيديو MP4/MOV/WebM. تختلف الحدود حسب المنصة.", "JPG/PNG/WebP images or MP4/MOV/WebM video. Limits vary by platform.")}
                      </p>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-2 rounded-2xl border border-border/60 bg-muted/30 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {media.map((m, idx) => (
                    <div key={m.url} className="group relative">
                      <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-primary">
                        {m.kind === "video" ? (
                          <FileVideo className="h-6 w-6" />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.url} alt={m.name} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeMediaAt(idx)}
                        disabled={uploading}
                        aria-label={t(`إزالة ${m.name}`, `Remove ${m.name}`)}
                        className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-destructive text-white shadow-sm transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        title={t("إزالة", "Remove")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      {isCarousel && idx === 0 && (
                        <span className="absolute -bottom-1 -left-1 rounded bg-primary px-1 py-0.5 text-[0.5rem] font-semibold text-primary-foreground">
                          {t("الأولى", "1st")}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {uploading && (
                  <div role="status" aria-live="polite" className="space-y-1.5 rounded-xl border border-primary/20 bg-primary/5 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium">{t("جاري رفع الميديا…", "Uploading media…")}</span>
                      <span className="tabular-nums text-muted-foreground">{uploadProgress}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={t("تقدم رفع الملف", "Media upload progress")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={uploadProgress}
                      className="h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <p className="truncate text-xs text-muted-foreground">
                    {isCarousel
                      ? t(`كاروسيل: ${media.length} صور`, `Carousel: ${media.length} images`)
                      : primaryMedia!.kind === "video"
                        ? t("فيديو واحد", "Single video")
                        : t("صورة واحدة", "Single image")}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-lg text-xs"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                    {t("إضافة ميديا", "Add media")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-lg text-xs"
                    disabled={uploading}
                    onClick={() => void clearMedia()}
                  >
                    {t("إزالة الكل", "Clear all")}
                  </Button>
                </div>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/x-matroska"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void onFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
            {primaryMedia?.kind === "video" && (
              <div className="mt-4 space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
                <div>
                  <h3 className="text-sm font-semibold">{t("صورة الفيديو المصغّرة", "Video thumbnail")}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {t("اختياري: ارفع JPG/PNG لـ YouTube وFacebook وLinkedIn. Instagram وTikTok يختاران لقطة من الفيديو.", "Optional: upload a JPG/PNG for YouTube, Facebook, and LinkedIn. Instagram and TikTok select a frame from the video.")}
                  </p>
                </div>
                {thumbnail && (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumbnail.url} alt={t("معاينة الصورة المصغّرة", "Thumbnail preview")} className="h-16 w-24 rounded-lg border object-cover" />
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{thumbnail.name}</span>
                    <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => { const old = thumbnail; setThumbnail(null); void removeStoredMedia([old]); }}>
                      {t("إزالة", "Remove")}
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => thumbnailInputRef.current?.click()}>
                    <ImagePlus className="mr-2 h-4 w-4" />
                    {thumbnail ? t("استبدال الصورة", "Replace image") : t("رفع صورة مصغّرة", "Upload thumbnail")}
                  </Button>
                  <span className="text-xs text-muted-foreground">JPG / PNG · 10MB max</span>
                </div>
                {selectedPlatforms.some((platform) => platform === "instagram" || platform === "tiktok") && (
                  <label className="block space-y-2">
                    <span className="flex items-center justify-between gap-3 text-xs font-medium">
                      <span>{t("اختيار لقطة الغلاف", "Choose cover frame")}</span>
                      <span className="tabular-nums text-muted-foreground">{thumbnailOffsetSeconds}s</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, Math.min(60, Math.floor(primaryMedia.durationSeconds ?? 30)))}
                      step={1}
                      value={thumbnailOffsetSeconds}
                      onChange={(event) => setThumbnailOffsetSeconds(Number(event.target.value))}
                      className="w-full accent-primary"
                    />
                    <span className="block text-xs text-muted-foreground">
                      {t("تُرسل اللقطة المختارة كموضع بالمللي ثانية إلى Instagram وTikTok.", "The selected frame position is sent in milliseconds to Instagram and TikTok.")}
                    </span>
                  </label>
                )}
                <input
                  ref={thumbnailInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  className="hidden"
                  onChange={(event) => {
                    void onThumbnailSelected(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </div>
            )}
          </div>

          {/* Platform selector */}
          <div className="rounded-3xl border border-border bg-card p-5">
            <h2 className="mb-4 text-sm font-semibold">{t("اختر المنصات", "Select Platforms")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(PLATFORM_META) as PlatformName[]).map((platform) => {
                const meta = PLATFORM_META[platform];
                const Icon = meta.icon;
                const conn = connectionFor(platform);
                const selected = selectedPlatforms.includes(platform);
                const connected = conn?.status === "active";
                const expired = conn?.status === "expired";
                const blockedReason = mediaBlockReason(platform);

                return (
                  <div
                    key={platform}
                    className={cn(
                      "group relative rounded-3xl border-2 p-4 transition-all duration-300",
                      selected
                        ? "border-primary bg-primary/5 shadow-md"
                        : connected && !blockedReason
                          ? "border-transparent bg-muted/30 hover:border-primary/30 hover:bg-muted/50 hover:shadow-sm"
                          : "border-dashed border-border/50 bg-background/30"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card shadow-sm transition-transform duration-300 group-hover:scale-105", meta.color)}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold tracking-tight">{meta.label}</p>
                        {connected ? (
                          <p className="truncate text-[0.7rem] font-medium text-muted-foreground">
                            {conn!.platform_account_name ?? t("متصل", "Connected")}
                          </p>
                        ) : expired ? (
                          <p className="text-[0.7rem] font-bold text-destructive">
                            {t("انتهت الصلاحية", "Expired")}
                          </p>
                        ) : (
                          <p className="text-[0.7rem] font-medium text-muted-foreground/70">
                            {t("غير متصل", "Not connected")}
                          </p>
                        )}
                      </div>
                      {selected && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                          <Check className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>

                    {connected ? (
                      <button
                        type="button"
                        onClick={() => togglePlatform(platform)}
                        disabled={!!blockedReason}
                        title={blockedReason ?? ""}
                        className={cn(
                          "mt-4 w-full rounded-2xl border-2 px-3 py-2.5 text-[0.8rem] font-bold transition-all duration-300",
                          selected
                            ? "border-primary bg-primary text-primary-foreground shadow-md"
                            : blockedReason
                              ? "cursor-not-allowed border-destructive/20 bg-background/50 text-muted-foreground opacity-60"
                              : "border-border/60 bg-background/50 hover:border-primary/40 hover:text-primary hover:shadow-sm"
                        )}
                      >
                        {blockedReason ?? (selected ? t("محدد ✓", "Selected ✓") : t("اختيار", "Select"))}
                      </button>
                    ) : expired ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3 w-full rounded-xl border-destructive/40 text-destructive hover:text-destructive"
                        onClick={() => void startOAuth(platform)}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        {t("إعادة الربط", "Reconnect")}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3 w-full rounded-xl"
                        onClick={() => void startOAuth(platform)}
                      >
                        <Link2 className="mr-1 h-3.5 w-3.5" />
                        {t("ربط الحساب", "Connect")}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            {media.length > 0 && (
              <p className="mt-3 text-[0.65rem] text-muted-foreground">
                {t(
                  "المنصات غير المتوافقة مع الميديا الحالية معطّلة تلقائياً.",
                  "Platforms incompatible with the current media are auto-disabled."
                )}
              </p>
            )}
          </div>

          {publishable.includes("tiktok") && (
            <div className="space-y-4 rounded-3xl border border-border bg-card p-5">
              <div>
                <h2 className="text-sm font-semibold">{t("إعدادات TikTok", "TikTok post settings")}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("تُحمّل خيارات الخصوصية والتفاعل من الحساب المتصل. قد تقيّد TikTok الظهور العام للتطبيقات غير المعتمدة.", "Privacy and interaction options come from the connected account. TikTok may restrict public visibility for unaudited apps.")}
                </p>
              </div>
              {tiktokSettingsLoading ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("جاري تحميل إعدادات الحساب…", "Loading account settings…")}
                </p>
              ) : tiktokCreatorInfo ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium">{t("من يمكنه مشاهدة الفيديو؟", "Who can watch this video?")}</span>
                    <select
                      value={tiktokPrivacyLevel}
                      onChange={(event) => setTiktokPrivacyLevel(event.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <option value="">{t("اختر مستوى الخصوصية…", "Choose a privacy level…")}</option>
                      {tiktokCreatorInfo.privacyLevelOptions.map((option) => (
                        <option key={option} value={option}>
                          {option === "PUBLIC_TO_EVERYONE"
                            ? t("الجميع", "Everyone")
                            : option === "MUTUAL_FOLLOW_FRIENDS"
                              ? t("الأصدقاء المتبادلون", "Mutual followers")
                              : option === "FOLLOWER_OF_CREATOR"
                                ? t("المتابعون", "Followers")
                                : t("أنا فقط", "Only me")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {([
                      ["comment", t("السماح بالتعليقات", "Allow comments"), tiktokCreatorInfo.commentDisabled, tiktokAllowComment, setTiktokAllowComment],
                      ["duet", t("السماح بالـ Duet", "Allow Duet"), tiktokCreatorInfo.duetDisabled, tiktokAllowDuet, setTiktokAllowDuet],
                      ["stitch", t("السماح بالـ Stitch", "Allow Stitch"), tiktokCreatorInfo.stitchDisabled, tiktokAllowStitch, setTiktokAllowStitch],
                    ] as const).map(([key, label, unavailable, checked, setChecked]) => (
                      <label key={key} className={cn("flex items-center gap-2 rounded-xl border border-border p-3 text-xs", unavailable && "opacity-50")}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={unavailable}
                          onChange={(event) => setChecked(event.target.checked)}
                          className="h-4 w-4 accent-primary"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {tiktokCreatorInfo.maxVideoPostDurationSec && (
                    <p className="text-[0.7rem] text-muted-foreground">
                      {t("الحد الأقصى لطول الفيديو لهذا الحساب:", "Maximum video length for this account:")} {tiktokCreatorInfo.maxVideoPostDurationSec} {t("ثانية", "seconds")}
                    </p>
                  )}
                  <label className="flex items-start gap-2 text-xs leading-relaxed">
                    <input
                      type="checkbox"
                      checked={tiktokConsent}
                      onChange={(event) => setTiktokConsent(event.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary"
                    />
                    <span>{t("أوافق على إرسال الفيديو وإعدادات النشر المختارة إلى TikTok للنشر على الحساب المتصل.", "I consent to sending this video and the selected posting settings to TikTok for publication on the connected account.")}</span>
                  </label>
                </>
              ) : (
                <p className="text-sm text-destructive">
                  {t("تعذر تحميل إعدادات TikTok. أعد ربط الحساب أو أعد المحاولة.", "TikTok settings could not be loaded. Reconnect the account or try again.")}
                </p>
              )}
            </div>
          )}

          {publishable.includes("youtube") && (
            <div className="space-y-4 rounded-3xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold">{t("إعدادات YouTube", "YouTube settings")}</h2>
              <label className="block space-y-1.5">
                <span className="flex items-center justify-between text-xs font-medium">
                  {t("عنوان YouTube", "YouTube title")}
                  <span className={cn("text-[0.65rem]", youtubeTitle.length > 100 ? "text-destructive" : "text-muted-foreground")}>
                    {youtubeTitle.length}/100
                  </span>
                </span>
                <input
                  value={youtubeTitle}
                  maxLength={100}
                  onChange={(event) => setYoutubeTitle(event.target.value)}
                  placeholder={t("اكتب عنواناً دقيقاً وجذاباً (أو استخدم أول سطر من الوصف)", "Write a clear, compelling title (or use the first line of the description)")}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  {t("اجعل الوصف أدناه مكتملاً حتى لو كان العنوان مختصراً.", "Keep the description below complete even when the title is short.")}
                </span>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium">{t("الظهور", "Visibility")}</span>
                <select
                  value={youtubePrivacy}
                  onChange={(event) => setYoutubePrivacy(event.target.value as "public" | "unlisted" | "private")}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="public">{t("عام", "Public")}</option>
                  <option value="unlisted">{t("غير مدرج (بالرابط فقط)", "Unlisted (link only)")}</option>
                  <option value="private">{t("خاص", "Private")}</option>
                </select>
              </label>
            </div>
          )}

          {/* Caption editor */}
          <div className="rounded-3xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">{t("وصف المنشور", "Post description")}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("اكتب نصاً واضحاً وجذاباً، وستظهر معاينته لكل منصة قبل النشر.", "Write a clear, engaging description and preview it for every selected platform.")}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[0.7rem] font-medium text-muted-foreground">
                {caption.length} {t("حرف", "characters")}
              </span>
            </div>
            <Textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t("ابدأ بجملة تلفت الانتباه، ثم قدّم الفكرة بوضوح وأنهِ بدعوة مناسبة للتفاعل…", "Open with a strong hook, explain the idea clearly, and close with a natural call to action…")}
              className="min-h-[140px] resize-y rounded-2xl border-border/60 bg-background/50 p-4 text-sm leading-relaxed focus-visible:ring-primary/40"
            />
            <div className="mt-5 rounded-2xl border border-border/70 bg-muted/20 p-4">
              <label className="block space-y-2">
                <span className="flex items-center justify-between gap-3 text-sm font-semibold">
                  <span>{t("التعليق الأول بعد النشر", "First comment after publishing")}</span>
                  <span className="text-xs font-normal text-muted-foreground">{t("اختياري", "Optional")}</span>
                </span>
                <Textarea
                  value={firstCommentText}
                  maxLength={10000}
                  onChange={(event) => setFirstCommentText(event.target.value)}
                  placeholder={t("أضف رابطاً أو سؤالاً أو مورداً تريد تثبيته في أول تعليق…", "Add a link, question, or resource for the first comment…")}
                  aria-describedby="first-comment-help"
                  className="min-h-[76px] resize-y rounded-xl border-border/60 bg-background p-3 text-sm leading-relaxed focus-visible:ring-primary/40"
                />
                <span id="first-comment-help" className="block text-xs leading-relaxed text-muted-foreground">
                  {t("يُنشر بعد نجاح المنشور حيث تسمح صلاحيات المنصة. TikTok لا يتيح نشر تعليق أول عبر واجهة التطبيق.", "Posted after the post succeeds where the platform permissions allow it. TikTok does not expose first-comment publishing through its API.")}
                </span>
              </label>
            </div>
            {selectedPlatforms.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedPlatforms.map((p) => {
                  const m = PLATFORM_META[p];
                  const caption = visibleCaption(p);
                  const len = p === "threads" ? new TextEncoder().encode(caption).length : caption.length;
                  const over = len > m.captionLimit;
                  return (
                    <span
                      key={p}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[0.65rem] font-semibold",
                        over
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {m.label}: {len}/{m.captionLimit}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Customize per platform */}
          {selectedPlatforms.length > 1 && (
            <div className="rounded-3xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold">
                {t("تخصيص الكابشن لكل منصة", "Customize per Platform")}
              </h2>
              <div className="space-y-3">
                {selectedPlatforms.map((p) => (
                  <div key={p} className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      {PLATFORM_META[p].label}
                    </label>
                    <Textarea
                      value={customCaptions[p] ?? ""}
                      onChange={(e) =>
                        setCustomCaptions((prev) => ({ ...prev, [p]: e.target.value }))
                      }
                      placeholder={t("اتركه فارغاً لاستخدام الوصف الأساسي", "Leave empty to use the main description")}
                      className="min-h-[80px] resize-y rounded-xl border-border/60 bg-background/50 p-3 text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column: previews + action bar */}
        <div className="space-y-5">
          <div className="rounded-3xl border border-border bg-card p-5">
            <h2 className="mb-4 text-sm font-semibold">{t("معاينة حية", "Live Preview")}</h2>
            {selectedPlatforms.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30">
                <p className="px-4 text-center text-sm text-muted-foreground">
                  {t("اختر منصة لعرض المعاينة", "Select a platform to preview")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {selectedPlatforms.map((p) => (
                  <div key={p} className="rounded-2xl border border-border/60 bg-background/40 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-[0.65rem] font-semibold text-muted-foreground">
                      {PLATFORM_META[p].label}
                    </p>
                    <PlatformPreview platform={p} data={previewData(p)} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action bar */}
          <div className="rounded-3xl border border-border bg-card p-5">
            <div className="space-y-3">
              {showSchedule ? (
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="mb-1 block text-[0.65rem] font-semibold text-muted-foreground">
                      {t("التاريخ", "Date")}
                    </label>
                    <input
                      type="date"
                      value={scheduleDate}
                      min={scheduleDateMin}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="mb-1 block text-[0.65rem] font-semibold text-muted-foreground">
                      {t("الوقت", "Time")}
                    </label>
                    <input
                      type="time"
                      value={scheduleTime}
                      min={scheduleDate === scheduleDateMin ? scheduleTimeMin : undefined}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                    />
                  </div>
                </div>
              ) : null}
              {showSchedule && timezone && (
                <p className="text-[0.65rem] text-muted-foreground">
                  {t("كل الأوقات بتوقيت القاهرة (Africa/Cairo)", "All times are Cairo time (Africa/Cairo)")}
                </p>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={onPublish}
                  disabled={
                    publishing ||
                    publishable.length === 0 ||
                    (publishable.includes("tiktok") &&
                      (tiktokSettingsLoading || !tiktokCreatorInfo || !tiktokPrivacyLevel || !tiktokConsent))
                  }
                  className="h-12 flex-1 rounded-xl font-semibold shadow-lg"
                >
                  {publishing ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  {publishing
                    ? t("جاري الإرسال…", "Sending…")
                    : showSchedule
                      ? t("جدولة", "Schedule")
                      : t("نشر الآن", "Publish Now")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSchedule(!showSchedule)}
                  className={cn("h-12 gap-2 rounded-xl px-4", showSchedule && "border-primary text-primary")}
                >
                  <Clock className="h-4 w-4" />
                  {showSchedule ? t("إلغاء الجدولة", "Cancel schedule") : t("جدولة لوقت لاحق", "Schedule for later")}
                </Button>
              </div>

              {publishable.length > 0 && (
                <p className="text-center text-[0.7rem] text-muted-foreground">
                  {t(
                    `سيتم النشر على: ${publishable.map((p) => PLATFORM_META[p].label).join("، ")}`,
                    `Will publish to: ${publishable.map((p) => PLATFORM_META[p].label).join(", ")}`
                  )}
                  {showSchedule && scheduleDate && scheduleTime
                    ? t(
                        ` — في ${scheduleDate} ${scheduleTime}`,
                        ` — on ${scheduleDate} ${scheduleTime}`
                      )
                    : t(" — الآن", " — now")}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
