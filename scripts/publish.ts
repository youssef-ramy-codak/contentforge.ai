import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const requiredEnvironment = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ENCRYPTION_KEY",
  "YOUTUBE_CLIENT_ID",
  "YOUTUBE_CLIENT_SECRET",
  "CRON_SECRET",
];

async function main() {
  const [command, argument] = process.argv.slice(2);
  if (!command || !["preflight", "connections", "enqueue", "run-next", "status"].includes(command)) {
    console.log("Usage: npm run publish -- preflight | connections | enqueue <postId> | run-next | status <postId>");
    process.exitCode = 2;
    return;
  }

  const { createServiceClient } = await import("@/lib/supabase/admin");
  const supabase = createServiceClient();

  if (command === "preflight") {
    console.log("Platform | Environment variables | Connection | Token expiry | Next scheduled job");
    const { data: connections, error: connectionError } = await supabase
      .from("platform_connections_safe")
      .select("platform, status, token_expires_at");
    const { data: nextJobs, error: jobError } = await supabase
      .from("publishing_jobs")
      .select("run_at, target:post_platform_targets(platform)")
      .eq("status", "pending")
      .order("run_at")
      .limit(10);
    const nextByPlatform = new Map<string, string>();
    for (const job of nextJobs ?? []) {
      const target = job.target as unknown as { platform?: string } | null;
      if (target?.platform && !nextByPlatform.has(target.platform)) nextByPlatform.set(target.platform, job.run_at);
    }
    const commonPresent = requiredEnvironment.filter((name) => process.env[name]).length;
    for (const platform of ["youtube", "instagram", "threads", "facebook", "linkedin"]) {
      const names = platform === "youtube"
        ? ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"]
        : platform === "instagram" || platform === "facebook"
          ? ["INSTAGRAM_CLIENT_ID", "INSTAGRAM_CLIENT_SECRET", "FACEBOOK_CLIENT_ID", "FACEBOOK_CLIENT_SECRET"]
          : platform === "linkedin"
            ? ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"]
            : [];
      const present = names.filter((name) => Boolean(process.env[name]));
      const missing = names.filter((name) => !process.env[name]);
      const envCell = `${present.join(", ") || "none"}${missing.length ? `; missing: ${missing.join(", ")}` : ""}`;
      const connection = connections?.find((item) => item.platform === platform);
      const state = connectionError ? "unavailable" : connection?.status ?? "not connected";
      const expiry = connection?.token_expires_at ?? "—";
      const next = jobError ? "unavailable" : nextByPlatform.get(platform) ?? "—";
      console.log(`${platform} | ${envCell} | ${state} | ${expiry} | ${next}`);
    }
    if (connectionError) console.log(`Database connections check failed: ${connectionError.message}`);
    if (jobError) console.log(`Scheduled jobs check failed: ${jobError.message}`);
    console.log(`Common environment variables: ${commonPresent}/${requiredEnvironment.length} present (names only)`);
    if (process.env.YOUTUBE_PUBLIC_POSTS_CONFIRMED !== "true") console.log("Public YouTube posting: locked; owner confirmation required");
    return;
  }

  if (command === "connections") {
    const { data, error } = await supabase.from("platform_connections_safe")
      .select("platform, platform_account_name, status, token_expires_at, last_error")
      .order("platform");
    if (error) throw new Error(`Could not load connections: ${error.message}`);
    console.table((data ?? []).map((item) => ({
      platform: item.platform,
      account: item.platform_account_name ?? "—",
      status: item.status,
      expires: item.token_expires_at ?? "never/unknown",
      error: item.last_error ?? "—",
    })));
    return;
  }

  if (command === "run-next") {
    const { runNextStep } = await import("@/lib/publish/run");
    console.log(JSON.stringify(await runNextStep(), null, 2));
    return;
  }

  if (!argument || !/^[0-9a-f-]{36}$/i.test(argument)) throw new Error(`${command} requires a valid post UUID`);

  if (command === "enqueue") {
    const { data: post, error: postError } = await supabase.from("publishing_posts")
      .select("id, scheduled_at").eq("id", argument).maybeSingle();
    if (postError || !post) throw new Error("Post not found");
    const { data: targets, error: targetError } = await supabase.from("post_platform_targets")
      .select("id, platform, platform_post_id, status")
      .eq("post_id", argument);
    if (targetError || !targets?.length) throw new Error("Post has no platform targets");
    const runAt = post.scheduled_at ?? new Date().toISOString();
    for (const target of targets) {
      if (target.status === "unknown" || target.status === "needs_reauth") continue;
      if (!target.platform_post_id && target.status !== "failed") {
        const { error } = await supabase.from("post_platform_targets").update({ status: "queued" }).eq("id", target.id);
        if (error) throw new Error(`Could not queue ${target.platform}: ${error.message}`);
      }
      const { data: existing } = await supabase.from("publishing_jobs").select("id")
        .eq("post_platform_target_id", target.id).order("created_at", { ascending: false }).limit(1);
      if (existing?.[0]) {
        const { error } = await supabase.from("publishing_jobs").update({ status: "pending", run_at: runAt, attempts: 0, locked_at: null, lease_expires_at: null }).eq("id", existing[0].id);
        if (error) throw new Error(`Could not update ${target.platform} job: ${error.message}`);
      } else {
        const { error } = await supabase.from("publishing_jobs").insert({ post_platform_target_id: target.id, run_at: runAt });
        if (error) throw new Error(`Could not create ${target.platform} job: ${error.message}`);
      }
    }
    console.log(`Queued eligible target steps for post ${argument}.`);
    return;
  }

  if (command === "status") {
    const { data, error } = await supabase.from("publishing_posts").select(`
      id, status, scheduled_at, targets:post_platform_targets(
        id, platform, status, platform_post_id, platform_post_url,
        external_comment_id, comment_pending, unknown_reason,
        events:publish_events(id, step, status, at)
      )
    `).eq("id", argument).maybeSingle();
    if (error || !data) throw new Error("Post not found");
    console.log(JSON.stringify(data, null, 2));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Publishing CLI failed");
  process.exitCode = 1;
});
