import { createClient } from "@/lib/supabase/server";
import { jsonError, jsonOk } from "@/lib/api/response";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!id) return jsonError("Missing provider id", 400);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { error } = await supabase
    .from("user_providers")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return jsonError("Failed to delete provider", 500);
  return jsonOk({ deleted: true });
}
