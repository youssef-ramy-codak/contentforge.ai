"use client";

import { Clapperboard, FileText, Languages } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/components/shared/i18n-provider";

export function HeroStudioMockup({
  mode = "visual",
}: {
  mode?: "visual" | "content";
}) {
  const { t } = useI18n();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.12, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-lg lg:max-w-none"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_70%)] blur-2xl"
      />
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_24px_60px_-36px_rgba(28,25,23,0.4)]">
        <div className="flex h-10 items-center gap-2 border-b border-border/70 bg-muted/50 px-3.5 sm:h-11 sm:px-4">
          <span className="h-2 w-2 rounded-full bg-border sm:h-2.5 sm:w-2.5" />
          <span className="h-2 w-2 rounded-full bg-border sm:h-2.5 sm:w-2.5" />
          <span className="h-2 w-2 rounded-full bg-border sm:h-2.5 sm:w-2.5" />
          <div className="ms-2 h-2 w-16 rounded-full bg-border/80 sm:ms-3 sm:h-2.5 sm:w-24" />
        </div>

        <div className="flex min-h-0">
          <div className="flex w-12 shrink-0 flex-col items-center gap-2.5 border-e border-border/70 bg-muted/30 py-4 sm:w-14 sm:gap-3 sm:py-5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary sm:h-10 sm:w-10 sm:rounded-xl">
              <Clapperboard className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground sm:h-10 sm:w-10">
              <FileText className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground sm:h-10 sm:w-10">
              <Languages className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>

          {mode === "content" ? (
            <div className="flex flex-1 flex-col justify-center gap-4 p-4 sm:gap-5 sm:p-6">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-[0.72rem] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {t.marketing.heroBadge}
              </div>

              <h1 className="text-[1.55rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[1.85rem]">
                {t.marketing.heroTitleLead}{" "}
                <span className="text-primary">{t.marketing.heroTitleAccent}</span>
              </h1>

              <p className="text-[0.88rem] leading-[1.75] text-muted-foreground sm:text-[0.95rem]">
                {t.marketing.heroSubtitle}
              </p>
            </div>
          ) : (
            <div className="relative flex min-h-[280px] flex-1 items-center justify-center bg-card p-8 sm:min-h-[320px]">
              <div className="absolute inset-6 rounded-xl border border-dashed border-border/50" />
              <motion.div
                className="relative h-3.5 w-[58%] rounded-full bg-primary/35"
                animate={{ opacity: [0.55, 0.9, 0.55], scaleX: [0.96, 1, 0.96] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
