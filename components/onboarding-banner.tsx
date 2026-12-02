"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X, Timer } from "lucide-react";

const STORAGE_KEY = "cf_free_banner_dismissed_v2";

export function OnboardingBanner() {
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    if (typeof window !== "undefined") {
      const val = localStorage.getItem(STORAGE_KEY);
      if (val === "1") setDismissed(true);
    }
  }, []);

  function handleDismiss() {
    setDismissed(true);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, "1");
    }
  }

  if (!mounted || dismissed) return null;

  return (
    <div
      className="relative z-50 w-full overflow-hidden"
      style={{
        background:
          "linear-gradient(90deg, #6d28d9 0%, #7c3aed 40%, #4f46e5 80%, #6d28d9 100%)",
        backgroundSize: "200% 100%",
        animation: "cf-shimmer 4s linear infinite",
      }}
    >
      {/* Subtle animated shimmer layer */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.10) 50%, transparent 60%)",
          backgroundSize: "200% 100%",
          animation: "cf-shimmer-shine 3s ease-in-out infinite",
        }}
      />

      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        {/* Left: icon + text */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </span>
          <p className="truncate text-[0.8rem] font-medium leading-snug text-white sm:text-[0.85rem]">
            <span className="font-bold">ContentForge مجاني تماماً الآن</span>
            {" — "}
            <span className="text-white/85">
              استخدم كل الأدوات بدون أي تكلفة. هذه الفترة التجريبية محدودة.
            </span>
          </p>
        </div>

        {/* Right: badge + timer + close */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[0.72rem] font-semibold text-white backdrop-blur-sm sm:inline-flex">
            <Timer className="h-3 w-3" />
            فترة محدودة
          </span>
          <Link
            href="/dashboard/billing"
            className="hidden rounded-full bg-white px-3.5 py-1.5 text-[0.72rem] font-bold text-violet-700 shadow-sm transition hover:bg-white/90 sm:inline-block"
          >
            تعرف أكثر
          </Link>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إغلاق الإشعار"
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* keyframes injected inline */}
      <style>{`
        @keyframes cf-shimmer {
          0%   { background-position: 0% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes cf-shimmer-shine {
          0%   { background-position: -200% 0; opacity: 0; }
          40%  { opacity: 1; }
          60%  { opacity: 1; }
          100% { background-position: 200% 0; opacity: 0; }
        }
      `}</style>
    </div>
  );
}
