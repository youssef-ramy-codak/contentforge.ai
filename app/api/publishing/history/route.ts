import { createClient } from "@/lib/supabase/server";
import { jsonOk, jsonError } from "@/lib/api/response";
import { createServiceClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  const svc = createServiceClient();

  const { data: posts, error: postsError } = await svc
    .from("publishing_posts")
    .select(`
      id,
      base_caption,
      media_type,
      status,
      scheduled_at,
      created_at,
      targets:post_platform_targets(
        id,
        platform,
        status,
        platform_post_url,
        platform_post_id,
        external_comment_id,
        comment_pending,
        unknown_reason,
        error_message,
        thumbnail_status,
        thumbnail_error,
        events:publish_events(id, step, status, at, request_summary, response_summary)
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (postsError) return jsonError(postsError.message, 500);
  return jsonOk({ posts: posts ?? [] });
}
