import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Profile } from "@/types";

export type AuthProfile = {
  user: User;
  profile: Profile;
  displayName: string;
  avatarUrl: string | null;
  initials: string;
};

function metaName(user: User): string | null {
  const m = user.user_metadata ?? {};
  return (
    (typeof m.full_name === "string" && m.full_name) ||
    (typeof m.name === "string" && m.name) ||
    null
  );
}

function metaAvatar(user: User): string | null {
  const m = user.user_metadata ?? {};
  return (
    (typeof m.avatar_url === "string" && m.avatar_url) ||
    (typeof m.picture === "string" && m.picture) ||
    null
  );
}

export function displayNameFrom(user: User, profile: Profile | null): string {
  const name = profile?.full_name?.trim() || metaName(user)?.trim();
  if (name) return name;
  const email = user.email ?? "";
  return email.includes("@") ? email.split("@")[0]! : email || "User";
}

export function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

/** Load profile; create/sync row if missing so dashboard always has data. */
export async function ensureAuthProfile(
  supabase: SupabaseClient,
): Promise<AuthProfile | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return null;

  const { data: existing } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  let profile = existing as Profile | null;
  const fromMetaName = metaName(user);
  const fromMetaAvatar = metaAvatar(user);

  if (!profile) {
    const insertPayload = {
      id: user.id,
      full_name: fromMetaName,
      avatar_url: fromMetaAvatar,
      preferred_language: "ar",
      theme: "system",
    };
    const { data: created, error } = await supabase
      .from("profiles")
      .upsert(insertPayload, { onConflict: "id" })
      .select("*")
      .single();

    if (error) {
      // Table may not exist yet — still return a synthetic profile for UI
      profile = {
        id: user.id,
        full_name: fromMetaName,
        avatar_url: fromMetaAvatar,
        preferred_language: "ar",
        theme: "system",
        created_at: new Date().toISOString(),
      };
    } else {
      profile = created as Profile;
    }
  } else {
    const patch: Partial<Profile> = {};
    if (!profile.full_name && fromMetaName) patch.full_name = fromMetaName;
    if (!profile.avatar_url && fromMetaAvatar) patch.avatar_url = fromMetaAvatar;

    if (Object.keys(patch).length > 0) {
      const { data: updated } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", user.id)
        .select("*")
        .single();
      if (updated) profile = updated as Profile;
      else profile = { ...profile, ...patch };
    }
  }

  const displayName = displayNameFrom(user, profile);
  return {
    user,
    profile,
    displayName,
    avatarUrl: profile.avatar_url || fromMetaAvatar,
    initials: initialsFrom(displayName),
  };
}
