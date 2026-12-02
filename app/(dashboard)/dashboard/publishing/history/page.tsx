"use client";

import * as React from "react";
import { useI18n } from "@/components/shared/i18n-provider";
import { toast } from "sonner";
import { Calendar, ExternalLink, Globe, Loader2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { formatCairoSchedule } from "@/lib/publish/time";

type PostWithTargets = {
  id: string;
  base_caption: string | null;
  media_type: string | null;
  status: string;
  scheduled_at: string | null;
  created_at: string;
  targets: Array<{
    id: string;
    platform: string;
    status: string;
    platform_post_url: string | null;
    platform_post_id: string | null;
    external_comment_id: string | null;
    comment_pending: boolean;
    unknown_reason: string | null;
    error_message: string | null;
    thumbnail_status: string;
    thumbnail_error: string | null;
    events: Array<{ id: string; step: string; status: string; at: string }>;
  }>;
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-blue-500/15 text-blue-600",
  publishing: "bg-amber-500/15 text-amber-600",
  published: "bg-success/15 text-success",
  partially_failed: "bg-warning/15 text-warning",
  failed: "bg-destructive/15 text-destructive",
  unknown: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  needs_reauth: "bg-warning/15 text-warning",
};

const STATUS_LABELS: Record<string, { ar: string; en: string }> = {
  draft: { ar: "مسودة", en: "Draft" },
  scheduled: { ar: "مجدول", en: "Scheduled" },
  publishing: { ar: "جاري النشر", en: "Publishing" },
  queued: { ar: "في الانتظار", en: "Queued" },
  pending: { ar: "في الانتظار", en: "Pending" },
  published: { ar: "تم النشر", en: "Published" },
  partially_failed: { ar: "نجح جزئياً", en: "Partially failed" },
  failed: { ar: "فشل", en: "Failed" },
  claimed: { ar: "تم الحجز", en: "Claimed" },
  uploading: { ar: "جاري رفع الفيديو", en: "Uploading video" },
  commenting: { ar: "إضافة التعليق الأول", en: "Adding first comment" },
  done: { ar: "اكتمل", en: "Complete" },
  unknown: { ar: "يحتاج مراجعة", en: "Needs review" },
  needs_reauth: { ar: "أعد ربط الحساب", en: "Reconnect account" },
};

const PLATFORM_LABELS: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  threads: "Threads",
  tiktok: "TikTok",
  youtube: "YouTube",
  linkedin: "LinkedIn",
};

/** Posts that are still moving through the queue and need live updates. */
const isInFlight = (post: { status: string; targets: Array<{ status: string; thumbnail_status: string }> }) =>
  post.status === "publishing" ||
  post.targets.some((target) => ["queued", "claimed", "uploading", "publishing", "commenting"].includes(target.status) || ["pending", "processing"].includes(target.thumbnail_status));

export default function PublishingHistoryPage() {
  const { locale } = useI18n();
  const [posts, setPosts] = React.useState<PostWithTargets[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("all");
  const [loadError, setLoadError] = React.useState(false);

  const [retrying, setRetrying] = React.useState<string | null>(null);
  const [videoUrls, setVideoUrls] = React.useState<Record<string, string>>({});
  const [resolving, setResolving] = React.useState<string | null>(null);

  const load = React.useCallback(async (isCancelled: () => boolean = () => false) => {
    try {
      const res = await fetch("/api/publishing/history", { cache: "no-store" });
      if (!res.ok) throw new Error("History request failed");
      const json = (await res.json()) as { posts: PostWithTargets[] };
      if (!isCancelled()) { setPosts(json.posts ?? []); setLoadError(false); }
    } catch { if (!isCancelled()) setLoadError(true); }
    finally { if (!isCancelled()) setLoading(false); }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    void load(() => cancelled);
    return () => { cancelled = true; };
  }, [load]);

  // Refresh every 5s while something is still being published.
  const hasInFlight = posts.some(isInFlight);
  React.useEffect(() => {
    if (!hasInFlight) return;
    let cancelled = false;
    const timer = window.setInterval(() => void load(() => cancelled), 5000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [hasInFlight, load]);

  async function onRetry(postId: string) {
    setRetrying(postId);
    try {
      const res = await fetch("/api/publishing/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Retry failed");
      toast.success(locale === "ar" ? "تمت إعادة المحاولة" : "Retrying the failed platforms");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : locale === "ar" ? "تعذرت إعادة المحاولة" : "Could not retry");
    } finally {
      setRetrying(null);
    }
  }

  async function onResolve(targetId: string, action: "mark_published" | "allow_retry" | "mark_comment_done" | "retry_comment") {
    setResolving(targetId);
    try {
      const res = await fetch("/api/publishing/resolve-unknown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, action, videoUrl: videoUrls[targetId] }),
      });
      const json = await res.json().catch(() => ({})) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Resolution failed");
      toast.success(locale === "ar" ? "تم تحديث حالة النشر" : "Publishing state updated");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : locale === "ar" ? "تعذرت معالجة الحالة" : "Could not resolve publishing state");
    } finally {
      setResolving(null);
    }
  }

  const statusLabel = (status: string) => STATUS_LABELS[status]?.[locale === "ar" ? "ar" : "en"] ?? status;

  const filtered = filter === "all"
    ? posts
    : posts.filter((p) => p.status === filter || p.targets.some((target) => target.status === filter));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">Publishing</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {locale === "ar" ? "سجل النشر" : "Publishing History"}
        </h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {["all", "scheduled", "publishing", "published", "partially_failed", "failed"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
              filter === s
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            {s === "all" ? (locale === "ar" ? "الكل" : "All") : statusLabel(s)}
          </button>
        ))}
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {locale === "ar" ? "تعذر تحميل سجل النشر. حدّث الصفحة وحاول مجدداً." : "Could not load publishing history. Refresh the page and try again."}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex min-h-[200px] items-center justify-center rounded-3xl border border-dashed border-border bg-card/50">
          <p className="text-sm text-muted-foreground">
            {locale === "ar" ? "لا توجد منشورات بعد" : "No posts yet"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((post) => (
            <div
              key={post.id}
              className="rounded-3xl border border-border bg-card p-5 transition-all hover:border-primary/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium">
                    {post.base_caption || (locale === "ar" ? "(بدون كابشن)" : "(No caption)")}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6rem] font-semibold",
                        STATUS_COLORS[post.status] ?? "bg-muted text-muted-foreground"
                      )}
                    >
                      {statusLabel(post.status)}
                    </span>
                    {post.scheduled_at && (
                      <span className="inline-flex items-center gap-1 text-[0.6rem] text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {formatCairoSchedule(post.scheduled_at, locale)}
                      </span>
                    )}
                    <span className="text-[0.6rem] text-muted-foreground">
                      {new Date(post.created_at).toLocaleDateString(locale === "ar" ? "ar-EG" : undefined)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {post.targets.map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6rem] font-medium",
                        t.status === "published" || t.status === "done"
                          ? "bg-success/10 text-success"
                          : t.status === "failed"
                            ? "bg-destructive/10 text-destructive"
                            : t.status === "unknown"
                              ? "bg-orange-500/15 text-orange-700 dark:text-orange-300"
                              : "bg-muted text-muted-foreground"
                      )}
                    >
                      {["queued", "claimed", "uploading", "publishing", "commenting"].includes(t.status) ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      {PLATFORM_LABELS[t.platform] ?? t.platform}
                      {t.thumbnail_status === "succeeded" && <span className="ms-1 rounded-full bg-success/10 px-2 py-0.5 text-[10px] text-success">{locale === "ar" ? "الغلاف جاهز" : "Thumbnail set"}</span>}
                      {t.thumbnail_status === "failed" && <span className="ms-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] text-destructive" title={t.thumbnail_error ?? undefined}>{locale === "ar" ? "تعذر الغلاف" : "Thumbnail failed"}</span>}
                      {(t.status === "published" || t.status === "done") && t.platform_post_url && (
                        <a
                          href={t.platform_post_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1 hover:text-foreground"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {post.targets.some((target) => target.events.length > 0) && (
                <details className="mt-4 rounded-xl border border-border/70 bg-background/50 p-3">
                  <summary className="cursor-pointer text-xs font-semibold">
                    {locale === "ar" ? "سجل خطوات النشر" : "Publishing step log"}
                  </summary>
                  <ol className="mt-3 space-y-3">
                    {post.targets.flatMap((target) => target.events.map((event) => ({ ...event, platform: target.platform })))
                      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
                      .map((event) => (
                        <li key={event.id} className="flex items-start justify-between gap-3 border-s-2 border-primary/20 ps-3 text-xs">
                          <span><strong>{PLATFORM_LABELS[event.platform] ?? event.platform}</strong> · {event.step} · {event.status}</span>
                          <time className="shrink-0 text-muted-foreground" dateTime={event.at}>{new Date(event.at).toLocaleString(locale === "ar" ? "ar-EG" : undefined)}</time>
                        </li>
                      ))}
                  </ol>
                </details>
              )}

              {post.targets.filter((target) => target.status === "unknown").map((target) => (
                <section key={target.id} aria-label={locale === "ar" ? "مراجعة نتيجة غير مؤكدة" : "Resolve uncertain result"} className="mt-4 space-y-3 rounded-2xl border border-orange-500/30 bg-orange-500/5 p-4">
                  <div>
                    <h3 className="text-sm font-semibold">{locale === "ar" ? "نتيجة غير مؤكدة — لن نعيد النشر تلقائياً" : "Uncertain result — publishing will not be retried automatically"}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{target.unknown_reason ?? target.error_message}</p>
                  </div>
                  {target.platform_post_id ? (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="min-h-11 rounded-xl border border-border px-3 text-xs font-semibold hover:bg-muted" disabled={resolving === target.id} onClick={() => void onResolve(target.id, "mark_comment_done")}>
                        {locale === "ar" ? "أكد أن التعليق موجود" : "Confirm comment exists"}
                      </button>
                      <button type="button" className="min-h-11 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50" disabled={resolving === target.id} onClick={() => void onResolve(target.id, "retry_comment")}>
                        {locale === "ar" ? "أعد محاولة التعليق يدوياً" : "Manually retry comment"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {target.platform === "youtube" && <>
                        <label className="block text-xs font-medium" htmlFor={`video-url-${target.id}`}>{locale === "ar" ? "رابط الفيديو لو تأكدت أنه نُشر" : "Video URL if you confirmed it was published"}</label>
                        <Input id={`video-url-${target.id}`} value={videoUrls[target.id] ?? ""} onChange={(event) => setVideoUrls((old) => ({ ...old, [target.id]: event.target.value }))} placeholder="https://www.youtube.com/watch?v=..." className="min-h-11 rounded-xl" />
                      </>}
                      <div className="flex flex-wrap gap-2">
                        {target.platform === "youtube" && <button type="button" className="min-h-11 rounded-xl border border-border px-3 text-xs font-semibold hover:bg-muted" disabled={resolving === target.id} onClick={() => void onResolve(target.id, "mark_published")}>
                          {locale === "ar" ? "اعتبره منشوراً (اكتب رابطه)" : "Mark published (enter URL)"}
                        </button>}
                        <button type="button" className="min-h-11 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50" disabled={resolving === target.id} onClick={() => void onResolve(target.id, "allow_retry")}>
                          {locale === "ar" ? "تأكدت أنه لم يُنشر — اسمح بإعادة المحاولة" : "Confirmed not published — allow retry"}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              ))}

              {post.targets.some((t) => t.error_message) && (
                <div className="mt-3 rounded-xl bg-destructive/5 p-3">
                  <p className="text-[0.65rem] font-medium text-destructive">
                    {locale === "ar" ? "الأخطاء" : "Errors"}:
                  </p>
                  {post.targets.filter((t) => t.error_message).map((t) => (
                    <p key={t.id} className="text-[0.6rem] text-destructive/80">
                      {PLATFORM_LABELS[t.platform] ?? t.platform}: {t.error_message}
                    </p>
                  ))}
                  {post.targets.some((t) => t.status === "failed" || (t.status === "published" && t.comment_pending)) && <button
                    type="button"
                    onClick={() => void onRetry(post.id)}
                    disabled={retrying === post.id}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-2.5 py-1 text-[0.65rem] font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                  >
                    {retrying === post.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                    {locale === "ar" ? "إعادة المحاولة" : "Retry failed"}
                  </button>}
                </div>
              )}
              {post.targets.some((target) => target.status === "published" && target.comment_pending) && (
                <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-800 dark:text-amber-200">
                  {locale === "ar" ? "الفيديو منشور، لكن التعليق الأول ما زال قيد المعالجة. إعادة المحاولة هنا تخص التعليق فقط." : "The video is published, but its first comment is still pending. Retrying here only retries the comment."}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
