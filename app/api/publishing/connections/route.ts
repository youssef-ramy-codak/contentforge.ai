import { createClient } from "@/lib/supabase/server";
import { jsonOk, jsonError } from "@/lib/api/response";
import { createServiceClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("platform_connections_safe")
    .select("*")
    .eq("user_id", user.id)
    .order("platform")
    .order("created_at", { ascending: true });

  if (error) return jsonError(error.message, 500);
  return jsonOk({ connections: data ?? [] });
}
