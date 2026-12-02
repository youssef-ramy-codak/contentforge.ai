import { createClient } from "@/lib/supabase/server";
import { jsonError, jsonOk } from "@/lib/api/response";
import { getBillingStatus } from "@/lib/billing/status";

const FREE_HISTORY_LIMIT = 5;

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  // Free plan: only last 5 conversations. Pro/Agency: full history.
  const billing = await getBillingStatus(user.id);
  const limit = billing.planId === "free" ? FREE_HISTORY_LIMIT : 1000;

  const { data, error } = await supabase
    .from("conversations")
    .select(
      "id, tool_type, title, output_language, provider_used, updated_at, is_favorite",
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) return jsonError("Failed to load history", 500);
  return jsonOk({ conversations: data ?? [], planId: billing.planId });
}
