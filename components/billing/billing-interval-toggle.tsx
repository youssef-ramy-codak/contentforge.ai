"use client";

import { LayoutGroup, motion } from "framer-motion";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";
import type { BillingInterval } from "@/lib/plans";
import { annualSavingsPercent } from "@/lib/plans";

export function BillingIntervalToggle({
  value,
  onChange,
  className,
}: {
  value: BillingInterval;
  onChange: (next: BillingInterval) => void;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const annual = value === "annual";
  const discountPercent = annualSavingsPercent("pro"); // Pro and Agency have the same discount percentage

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <LayoutGroup>
        <div
          role="tablist"
          aria-label={locale === "ar" ? "دورة الفوترة" : "Billing interval"}
          className="relative inline-flex items-center rounded-full border border-border/80 bg-card p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!annual}
            onClick={() => onChange("monthly")}
            className={cn(
              "relative z-10 rounded-full px-5 py-2 text-sm font-semibold transition-colors",
              !annual ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {!annual ? (
              <motion.span
                layoutId="billing-interval-pill"
                className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--primary)_70%,transparent)]"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            ) : null}
            <span className="relative">{t.common.monthly}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={annual}
            onClick={() => onChange("annual")}
            className={cn(
              "relative z-10 rounded-full px-5 py-2 text-sm font-semibold transition-colors",
              annual ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {annual ? (
              <motion.span
                layoutId="billing-interval-pill"
                className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--primary)_70%,transparent)]"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            ) : null}
            <span className="relative inline-flex items-center gap-1.5">
              {t.common.annual}
              {discountPercent > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-wide",
                    annual
                      ? "bg-primary-foreground/15 text-primary-foreground"
                      : "bg-primary/12 text-primary",
                  )}
                >
                  −{discountPercent}%
                </span>
              )}
            </span>
          </button>
        </div>
      </LayoutGroup>
      <p
        className={cn(
          "h-5 text-center text-xs font-medium transition-opacity",
          annual ? "text-primary opacity-100" : "opacity-0",
        )}
      >
        {t.common.saveAnnual}
      </p>
    </div>
  );
}
