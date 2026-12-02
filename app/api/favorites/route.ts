import { createClient } from "@/lib/supabase/server";
import { jsonError, jsonOk } from "@/lib/api/response";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const { data, error } = await supabase
    .from("favorites")
    .select(
      "id, conversation_id, conversations(id, title, tool_type, output_language)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return jsonError("Failed to load favorites", 500);
  return jsonOk({ favorites: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const body = (await request.json().catch(() => null)) as {
    conversationId?: string;
  } | null;
  const conversationId = body?.conversationId;
  if (!conversationId || !UUID_RE.test(conversationId)) {
    return jsonError("conversationId required", 400);
  }

  const { error } = await supabase.from("favorites").upsert({
    user_id: user.id,
    conversation_id: conversationId,
  });

  if (error) return jsonError("Failed to favorite", 500);

  await supabase
    .from("conversations")
    .update({ is_favorite: true })
    .eq("id", conversationId)
    .eq("user_id", user.id);

  return jsonOk({ ok: true });
}

/** Toggle-off: removes the favorite for the authenticated user only (RLS
 * policy favorites_delete_own is the DB-level backstop). */
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Unauthorized", 401);

  const body = (await request.json().catch(() => null)) as {
    conversationId?: string;
  } | null;
  const conversationId = body?.conversationId;
  if (!conversationId || !UUID_RE.test(conversationId)) {
    return jsonError("conversationId required", 400);
  }

  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id);

  if (error) return jsonError("Failed to unfavorite", 500);

  await supabase
    .from("conversations")
    .update({ is_favorite: false })
    .eq("id", conversationId)
    .eq("user_id", user.id);

  return jsonOk({ ok: true });
}
