import { createClient } from "@/lib/supabase/server";
import { jsonOk, jsonError } from "@/lib/api/response";
import { createServiceClient } from "@/lib/supabase/admin";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Unauthorized", 401);

  const svc = createServiceClient();
  const { error } = await svc
    .from("platform_connections")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return jsonError(error.message, 500);
  return jsonOk({ deleted: true });
}
