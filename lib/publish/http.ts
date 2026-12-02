import { timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { jsonError, jsonOk } from "@/lib/api/response";
import { runNextStep } from "./run";

function safeBearerMatch(value: string, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(value);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export async function handlePublishRun(request: Request) {
  const secret = process.env.CRON_SECRET;
  const isCron = Boolean(secret && safeBearerMatch(request.headers.get("authorization") ?? "", secret));
  if (request.method === "GET" && !secret) return jsonError("Cron authentication is not configured", 503);
  let userId: string | null = null;
  if (!isCron) {
    if (request.method !== "POST") return jsonError("Unauthorized", 401);
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return jsonError("Unauthorized", 401);
    userId = user.id;
  }

  let jobId: string | undefined;
  if (request.method === "POST") {
    const body = await request.json().catch(() => ({})) as { jobId?: unknown };
    if (body.jobId != null) {
      if (typeof body.jobId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.jobId)) return jsonError("Invalid job id", 400);
      jobId = body.jobId;
    }
  }
  if (userId && !jobId) return jsonError("A job id is required for a user-triggered run", 400);
  if (userId && jobId) {
    const admin = createServiceClient();
    const { data: job, error: jobError } = await admin.from("publishing_jobs").select("post_platform_target_id").eq("id", jobId).maybeSingle();
    if (jobError || !job) return jsonError("Publishing job not found", 404);
    const { data: target, error: targetError } = await admin.from("post_platform_targets").select("post_id").eq("id", job.post_platform_target_id).maybeSingle();
    if (targetError || !target) return jsonError("Publishing job not found", 404);
    const { data: post, error: postError } = await admin.from("publishing_posts").select("id").eq("id", target.post_id).eq("user_id", userId).maybeSingle();
    if (postError || !post) return jsonError("Publishing job not found", 404);
  }

  try {
    return jsonOk({ result: await runNextStep({ jobId }) });
  } catch (error) {
    console.error("[publish-run] step failed", error instanceof Error ? error.message : "unknown error");
    return jsonError("Publishing step failed. Check the target event log.", 500);
  }
}
