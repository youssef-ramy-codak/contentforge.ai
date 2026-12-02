import { createClient } from "@/lib/supabase/server";
import { getBillingStatus } from "@/lib/billing/status";
import { jsonError, jsonOk } from "@/lib/api/response";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const status = await getBillingStatus(user.id);
  return jsonOk(status);
}
