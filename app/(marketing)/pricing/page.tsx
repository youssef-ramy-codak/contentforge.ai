"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Gift, Sparkles } from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { BillingIntervalToggle } from "@/components/billing/billing-interval-toggle";
import {
  PLAN_GENERATION_LIMITS,
  PLAN_ORDER,
  PLAN_PRICES_EGP,
  displayMonthlyPrice,
  type BillingInterval,
  type PlanId,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

export default function PricingPage() {
  const { t, locale } = useI18n();
  const [interval, setInterval] = React.useState<BillingInterval>("monthly");
  const [freeAccessUntil, setFreeAccessUntil] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/free-access")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { freeAccessUntil?: string | null } | null) => {
        if (!cancelled) setFreeAccessUntil(data?.freeAccessUntil ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const freeUntilLabel = freeAccessUntil
    ? new Date(freeAccessUntil).toLocaleDateString(
        locale === "ar" ? "ar-EG" : "en-US",
        { day: "numeric", month: "long", year: "numeric" },
      )
    : null;

  function featuresFor(planId: PlanId) {
    const limit = PLAN_GENERATION_LIMITS[planId].toLocaleString("en-US");

    if (planId === "free") {
      // Free: 5 generations per 48 hours
      const gens = locale === "ar"
        ? `${limit} توليد كل 48 ساعة`
        : `${limit} generations / 48 hours`;
      return [t.marketing.freeF1, t.marketing.freeF2, gens, t.marketing.freeF3, t.marketing.freeF4];
    }

    // Pro & Agency: monthly quota
    const gens = locale === "ar"
      ? `${limit} توليد شهريًا`
      : `${limit} generations / month`;

    if (planId === "pro") {
      return [t.marketing.proF1, gens, t.marketing.proF2, t.marketing.proF3, t.marketing.proF4];
    }
    return [t.marketing.agencyF1, gens, t.marketing.agencyF2, t.marketing.agencyF3, t.marketing.agencyF4];
  }

  function meta(planId: PlanId) {
    if (planId === "free") return { name: t.marketing.freeName, tag: t.marketing.freeTag };
    if (planId === "pro") return { name: t.marketing.proName, tag: t.marketing.proTag };
    return { name: t.marketing.agencyName, tag: t.marketing.agencyTag };
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          {t.common.pricing}
        </h1>
        <p className="mt-3 text-muted-foreground">{t.marketing.byokNote}</p>

        {freeAccessUntil ? (
          <div className="mt-6 inline-flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-start">
            <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {locale === "ar"
                  ? "الخدمة مجانية بالكامل حاليًا لفترة محدودة"
                  : "Everything is completely free for a limited time"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {locale === "ar"
                  ? `سجّل الآن واحصل على مميزات أعلى باقة (Agency) مجانًا حتى ${freeUntilLabel} — بدون بطاقة ائتمان.`
                  : `Sign up now and get top-tier (Agency) features free until ${freeUntilLabel} — no credit card needed.`}
              </p>
            </div>
          </div>
        ) : null}

        <BillingIntervalToggle
          value={interval}
          onChange={setInterval}
          className="mt-8"
        />
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {PLAN_ORDER.map((planId) => {
          const { name, tag } = meta(planId);
          const highlight = planId === "pro";
          const price = displayMonthlyPrice(planId, interval);
          const annualTotal = PLAN_PRICES_EGP[planId].annual;

          return (
            <div
              key={planId}
              className={cn(
                "flex flex-col rounded-3xl border p-6 transition duration-300 hover:-translate-y-1",
                highlight
                  ? "border-primary/55 bg-card shadow-[0_24px_50px_-30px_color-mix(in_oklab,var(--primary)_55%,transparent)]"
                  : "border-border/80 bg-card/60",
              )}
            >
              {highlight ? (
                <p className="mb-3 inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t.common.mostPopular}
                </p>
              ) : (
                <div className="mb-3 h-[1.05rem]" aria-hidden />
              )}
              <h2 className="font-display text-2xl font-semibold tracking-tight">{name}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{tag}</p>
              <div className="mt-6 flex min-h-[3rem] items-baseline gap-1.5 overflow-hidden">
                {freeAccessUntil && planId !== "free" ? (
                  <>
                    <span className="text-base font-medium text-muted-foreground line-through decoration-2">
                      {t.common.currency} {price.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}
                    </span>
                    <span className="font-display inline-block text-[2.35rem] font-semibold tracking-tight text-emerald-600 dark:text-emerald-400">
                      {locale === "ar" ? "مجاناً" : "Free"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-medium text-muted-foreground">
                      {t.common.currency}
                    </span>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={`${planId}-${interval}`}
                        initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                        transition={{ type: "spring", stiffness: 340, damping: 28 }}
                        className="font-display inline-block text-[2.35rem] font-semibold tracking-tight"
                      >
                        {price.toLocaleString(locale === "ar" ? "ar-EG" : "en-US")}
                      </motion.span>
                    </AnimatePresence>
                    <span className="text-sm text-muted-foreground">{t.common.perMonth}</span>
                  </>
                )}
              </div>
              {freeAccessUntil && planId !== "free" ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {locale === "ar"
                    ? `حتى ${freeUntilLabel} — بعدها ${price.toLocaleString("ar-EG")} ${t.common.currency}${t.common.perMonth}`
                    : `Until ${freeUntilLabel} — then ${t.common.currency} ${price.toLocaleString("en-US")}${t.common.perMonth}`}
                </p>
              ) : interval === "annual" && planId !== "free" ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {locale === "ar"
                    ? `يُفوتر ${annualTotal.toLocaleString("ar-EG")} ج.م سنوياً`
                    : `Billed ${annualTotal.toLocaleString("en-US")} EGP / year`}
                </p>
              ) : (
                <div className="mt-1 h-4" aria-hidden />
              )}
              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-muted-foreground">
                {featuresFor(planId).map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                asChild
                className="mt-8 h-11 w-full rounded-xl"
                variant={highlight ? "default" : "outline"}
              >
                <Link href="/signup">{t.common.getStarted}</Link>
              </Button>
            </div>
          );
        })}
      </div>
    </main>
  );
}
