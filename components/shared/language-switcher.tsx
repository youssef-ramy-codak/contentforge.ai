"use client";

import { motion } from "framer-motion";
import { useI18n } from "@/components/shared/i18n-provider";
import type { Locale } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  function select(next: Locale) {
    if (next !== locale) setLocale(next);
  }

  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={cn(
        "relative inline-flex h-9 items-center rounded-full border border-border/80 bg-muted/50 p-0.5 shadow-[inset_0_1px_0_color-mix(in_oklab,white_8%,transparent)]",
        className,
      )}
    >
      {(["ar", "en"] as const).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => select(code)}
            className={cn(
              "relative z-10 min-w-[2.6rem] rounded-full px-2.5 py-1.5 text-[0.72rem] font-semibold tracking-wide transition-colors",
              active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
            aria-pressed={active}
          >
            {active ? (
              <motion.span
                layoutId="lang-pill"
                className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_16px_-8px_color-mix(in_oklab,var(--primary)_80%,transparent)]"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            ) : null}
            <span className="relative z-10">{code === "ar" ? "عربي" : "EN"}</span>
          </button>
        );
      })}
    </div>
  );
}
