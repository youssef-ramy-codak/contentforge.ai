"use client";

import React from "react";
import Link from "next/link";
import { Gift, Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/shared/i18n-provider";

type StatusPayload = { freeAccessUntil?: string | null };

/**
 * Topbar plan badge. During the limited-time free-access period it becomes a
 * green "100% free" ribbon; otherwise it is the usual amber upgrade badge.
 */
export function UpgradeBadge() {
  const pathname = usePathname();
  const { locale } = useI18n();
  const [freeAccess, setFreeAccess] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/billing/status", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as StatusPayload;
        if (!cancelled) setFreeAccess(Boolean(data.freeAccessUntil));
      } catch {
        // ignore — fall back to the paid-mode badge
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (pathname?.includes("/billing") || pathname?.includes("/login")) {
    return null;
  }

  if (freeAccess) {
    return (
      <Link
        href="/dashboard/billing"
        className="group relative flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-emerald-500/40 active:scale-95"
        aria-label={locale === "ar" ? "الخدمة مجانية حاليًا" : "Free for a limited time"}
      >
        <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-emerald-400 to-teal-600 opacity-30 blur-md transition-opacity duration-500 group-hover:opacity-60 animate-pulse" />
        <Gift className="h-3 w-3" />
        <span>{locale === "ar" ? "مجاني 100%" : "100% Free"}</span>
      </Link>
    );
  }

  return (
    <Link
      href="/dashboard/billing"
      className="group relative flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-amber-500/40 active:scale-95"
      aria-label={locale === "ar" ? "ترقية الباقة" : "Upgrade plan"}
    >
      {/* Glow pulse */}
      <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-amber-400 to-orange-600 opacity-30 blur-md transition-opacity duration-500 group-hover:opacity-60 animate-pulse" />
      <Sparkles className="h-3 w-3" />
      <span>{locale === "ar" ? "ترقية" : "Upgrade"}</span>
    </Link>
  );
}
