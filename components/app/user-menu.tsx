"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ensureAuthProfile, type AuthProfile } from "@/lib/auth/profile";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";

function AvatarCircle({
  profile,
  size = "md",
}: {
  profile: AuthProfile;
  size?: "sm" | "md" | "lg";
}) {
  const dim =
    size === "lg"
      ? "h-14 w-14 text-lg"
      : size === "sm"
        ? "h-8 w-8 text-[0.65rem]"
        : "h-9 w-9 text-xs";

  if (profile.avatarUrl) {
    return (
      <span
        className={cn(
          "relative inline-block overflow-hidden rounded-full bg-muted ring-2 ring-background",
          dim,
        )}
      >
        <Image
          src={profile.avatarUrl}
          alt={profile.displayName}
          fill
          className="object-cover"
          sizes="56px"
          unoptimized
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground ring-2 ring-background",
        dim,
      )}
      aria-hidden
    >
      {profile.initials}
    </span>
  );
}

export function UserMenu() {
  const { t } = useI18n();
  const router = useRouter();
  const [auth, setAuth] = React.useState<AuthProfile | null>(null);
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const data = await ensureAuthProfile(supabase);
        if (!cancelled) setAuth(data);
      } catch {
        if (!cancelled) setAuth(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  if (!auth) {
    return (
      <div className="flex items-center gap-2 rounded-full border border-border bg-card px-2 py-1">
        <span className="h-8 w-8 animate-pulse rounded-full bg-muted" />
        <span className="hidden h-3 w-16 animate-pulse rounded bg-muted sm:block" />
      </div>
    );
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex max-w-[13rem] items-center gap-2 rounded-full border border-border bg-card py-1 pe-2.5 ps-1 text-start transition hover:bg-muted/60"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <AvatarCircle profile={auth} size="sm" />
        <span className="hidden min-w-0 flex-1 truncate text-sm font-medium text-foreground sm:block">
          {auth.displayName}
        </span>
        <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-[calc(100%+0.4rem)] z-50 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-lg"
        >
          <div className="flex items-center gap-3 border-b border-border px-3 py-3">
            <AvatarCircle profile={auth} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {auth.displayName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {auth.user.email}
              </p>
            </div>
          </div>
          <div className="p-1.5">
            <Link
              href="/dashboard/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition hover:bg-muted"
            >
              <Settings className="h-4 w-4 text-muted-foreground" />
              {t.common.settings}
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive transition hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
              {t.common.logOut}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { AvatarCircle };
