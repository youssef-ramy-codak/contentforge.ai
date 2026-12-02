import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { jsonError, jsonOk } from "@/lib/api/response";
import { transitionTarget } from "@/lib/publish/state";
import { kickImmediateJobs } from "@/lib/publishing/kick";
import { resolveUnknownAction } from "@/lib/publish/idempotency";

function videoIdFromUrl(value: unknown): { id: string; url: string } | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    let id: string | null = null;
    if (url.hostname === "youtu.be") id = url.pathname.slice(1).split("/")[0] ?? null;
    else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? { id, url: `https://www.youtube.com/watch?v=${id}` } : null;
  } catch { return null; }
}

export async function POST(request: Request) {
  const auth = await createClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);
  const body = await request.json().catch(() => null) as { targetId?: unknown; action?: unknown; videoUrl?: unknown } | null;
  if (typeof body?.targetId !== "string" || !resolveUnknownAction(body.action)) return jsonError("Invalid resolution request", 400);

  const admin = createServiceClient();
  const { data: target, error: targetError } = await admin.from("post_platform_targets")
    .select("id, post_id, platform, status, platform_post_id, connection_id")
    .eq("id", body.targetId).eq("status", "unknown").maybeSingle();
  if (targetError || !target) return jsonError("Unknown target not found", 404);
  const { data: post, error: postError } = await admin.from("publishing_posts")
    .select("id").eq("id", target.post_id).eq("user_id", user.id).maybeSingle();
  if (postError || !post) return jsonError("Unknown target not found", 404);
  let nextStatus: "queued" | "published" | "done";
  let fields: Record<string, string | number | boolean | null>;
  let step: string;
  if (body.action === "mark_published") {
    if (target.platform !== "youtube") return jsonError("For this platform, mark it published only after its ID is safely recovered by the app; otherwise use the confirmed-not-published retry action.", 409);
    const video = videoIdFromUrl(body.videoUrl);
    if (!video) return jsonError("Enter a valid YouTube video URL", 400);
    nextStatus = "published";
    fields = { platform_post_id: video.id, platform_post_url: video.url, published_at: new Date().toISOString(), comment_pending: true, error_message: null, unknown_reason: null, upload_session_encrypted: null, upload_offset: 0, upload_total_bytes: null, upload_mime_type: null };
    step = "manual_video_confirmation";
  } else if (body.action === "allow_retry") {
    if (target.platform_post_id) return jsonError("A video ID is already saved; use the comment resolution action", 409);
    nextStatus = "queued";
    fields = { unknown_reason: null, error_message: null, attempt_id: crypto.randomUUID(), upload_session_encrypted: null, upload_offset: 0, upload_total_bytes: null, upload_mime_type: null };
    step = "manual_retry_approval";
  } else if (body.action === "mark_comment_done") {
    if (!target.platform_post_id) return jsonError("The published video ID is missing", 409);
    nextStatus = "done";
    fields = { comment_pending: false, unknown_reason: null, error_message: null };
    step = "manual_comment_confirmation";
  } else {
    if (!target.platform_post_id) return jsonError("The published video ID is missing", 409);
    nextStatus = "published";
    fields = { comment_pending: true, unknown_reason: null, error_message: null };
    step = "manual_comment_retry_approval";
  }

  try {
    await transitionTarget({ targetId: target.id, expected: ["unknown"], next: nextStatus, fields, step, eventStatus: "owner_resolved" });
  } catch {
    return jsonError("This target changed while you were resolving it. Reload and review the latest status.", 409);
  }

  const { data: jobs } = await admin.from("publishing_jobs").select("id")
    .eq("post_platform_target_id", target.id).order("created_at", { ascending: false }).limit(1);
  let jobId = jobs?.[0]?.id;
  if (nextStatus === "done") {
    if (jobId) await admin.from("publishing_jobs").update({ status: "done", locked_at: null, lease_expires_at: null }).eq("id", jobId);
  } else if (jobId) {
    await admin.from("publishing_jobs").update({ status: "pending", run_at: new Date().toISOString(), attempts: 0, locked_at: null, lease_expires_at: null }).eq("id", jobId);
  } else {
    const { data: inserted } = await admin.from("publishing_jobs").insert({ post_platform_target_id: target.id, run_at: new Date().toISOString() }).select("id").single();
    jobId = inserted?.id;
  }
  if (nextStatus !== "done" && jobId) kickImmediateJobs(request, [jobId]);
  return jsonOk({ status: nextStatus });
}
