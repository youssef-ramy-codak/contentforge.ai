import { createClient } from "@/lib/supabase/server";
import { jsonOk, jsonError } from "@/lib/api/response";
import { createServiceClient } from "@/lib/supabase/admin";
import { kickImmediateJobs } from "@/lib/publishing/kick";
import { recordStep, transitionTarget } from "@/lib/publish/state";

/**
 * Re-queues the failed platform targets of one of the caller's posts.
 * Targets that already published are left alone, so nothing is posted twice.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  const body = (await request.json().catch(() => null)) as { postId?: unknown } | null;
  if (typeof body?.postId !== "string") return jsonError("postId is required", 400);

  const svc = createServiceClient();
  const { data: post } = await svc
    .from("publishing_posts")
    .select("id")
    .eq("id", body.postId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!post) return jsonError("Post not found", 404);

  const { data: failed, error: targetsError } = await svc
    .from("post_platform_targets")
    .select("id, platform, platform_post_id, status, comment_pending, error_message")
    .eq("post_id", post.id);
  if (targetsError) return jsonError("Could not load the failed targets", 500);
  const retryable = (failed ?? []).filter((target) =>
    ["youtube", "instagram", "facebook", "threads", "linkedin"].includes(target.platform) && (
      (target.status === "failed" && !target.platform_post_id) ||
      (target.status === "published" && target.comment_pending && Boolean(target.platform_post_id) && Boolean(target.error_message))
    )
  );
  if (!retryable.length) return jsonError("No failed upload or known failed comment can be retried safely. Resolve uncertain results manually first.", 409);

  const targetIds = retryable.map((target) => target.id);
  for (const target of retryable) {
    try {
      if (target.status === "failed") {
        await transitionTarget({ targetId: target.id, expected: ["failed"], next: "queued", fields: { error_message: null, retry_count: 0, unknown_reason: null, attempt_id: crypto.randomUUID() }, step: "manual_retry", eventStatus: "owner_requested" });
      } else {
        await recordStep({ targetId: target.id, state: "published", step: "manual_comment_retry", eventStatus: "owner_requested", fields: { error_message: null } });
      }
    } catch {
      return jsonError("A target changed while retrying. Reload the history and review it.", 409);
    }
  }

  const { data: jobs, error: jobsError } = await svc
    .from("publishing_jobs")
    .update({ status: "pending", attempts: 0, run_at: new Date().toISOString(), locked_at: null, lease_expires_at: null })
    .in("post_platform_target_id", targetIds)
    .select("id");
  if (jobsError) return jsonError("Could not re-queue the post", 500);

  if (!jobs?.length) {
    const { data: inserted, error: insertError } = await svc.from("publishing_jobs")
      .insert(targetIds.map((post_platform_target_id) => ({ post_platform_target_id, run_at: new Date().toISOString() })))
      .select("id");
    if (insertError || !inserted?.length) return jsonError("Could not re-queue the post", 500);
    await svc.from("publishing_posts").update({ status: "publishing" }).eq("id", post.id);
    kickImmediateJobs(request, inserted.map((job) => job.id));
    return jsonOk({ retried: inserted.length });
  }

  await svc.from("publishing_posts").update({ status: "publishing" }).eq("id", post.id);

  kickImmediateJobs(request, (jobs ?? []).map((job) => job.id));
  return jsonOk({ retried: jobs?.length ?? 0 });
}
