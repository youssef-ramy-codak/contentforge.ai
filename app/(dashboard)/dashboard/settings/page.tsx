"use client";

import * as React from "react";
import { toast } from "sonner";
import { useI18n } from "@/components/shared/i18n-provider";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { ensureAuthProfile, type AuthProfile } from "@/lib/auth/profile";
import { AvatarCircle } from "@/components/app/user-menu";
import { useRouter } from "next/navigation";

export default function SettingsPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [auth, setAuth] = React.useState<AuthProfile | null>(null);
  const [fullName, setFullName] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const data = await ensureAuthProfile(supabase);
      if (cancelled || !data) return;
      setAuth(data);
      setFullName(data.profile.full_name ?? data.displayName);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!auth) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const name = fullName.trim();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name || null })
        .eq("id", auth.user.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      await supabase.auth.updateUser({ data: { full_name: name } });
      const refreshed = await ensureAuthProfile(supabase);
      if (refreshed) setAuth(refreshed);
      toast.success(locale === "ar" ? "تم حفظ الملف الشخصي" : "Profile saved");
      router.refresh();
    } catch {
      toast.error(t.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success(t.common.logOut);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="font-display text-3xl font-semibold">{t.common.settings}</h1>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">
          {locale === "ar" ? "الملف الشخصي" : "Profile"}
        </h2>
        {auth ? (
          <div className="flex items-center gap-4">
            <AvatarCircle profile={auth} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{auth.displayName}</p>
              <p className="truncate text-sm text-muted-foreground">
                {auth.user.email}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <span className="h-14 w-14 animate-pulse rounded-full bg-muted" />
            <div className="space-y-2">
              <div className="h-4 w-32 animate-pulse rounded bg-muted" />
              <div className="h-3 w-40 animate-pulse rounded bg-muted" />
            </div>
          </div>
        )}

        <form onSubmit={saveProfile} className="space-y-3 pt-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">{t.auth.fullName}</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.auth.fullName}
              className="h-11 rounded-xl"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {locale === "ar"
              ? "مع Google تظهر صورتك تلقائياً. مع البريد تظهر الأحرف الأولى حتى ترفع صورة لاحقاً."
              : "Google accounts show your photo automatically. Email accounts use initials until you add a photo."}
          </p>
          <Button type="submit" disabled={saving || !auth} className="rounded-xl">
            {saving ? t.common.loading : t.common.save}
          </Button>
        </form>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">{t.common.language}</h2>
        <LanguageSwitcher />
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">{t.common.theme}</h2>
        <ThemeToggle />
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">{t.common.providers}</h2>
        <Button asChild variant="outline">
          <a href="/dashboard/providers">{t.common.providers}</a>
        </Button>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">{t.common.billing}</h2>
        <Button asChild variant="outline">
          <a href="/dashboard/billing">{t.common.billing}</a>
        </Button>
      </section>

      <Button type="button" variant="destructive" onClick={signOut}>
        {t.common.logOut}
      </Button>
    </div>
  );
}
