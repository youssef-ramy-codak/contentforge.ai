"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Gift, Loader2, Sparkles } from "lucide-react";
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

type BillingStatus = {
  planId: PlanId;
  billingInterval: BillingInterval | null;
  generationsUsed: number;
  generationsLimit: number;
  /** ISO deadline of the limited-time free-access period (null = paid mode). */
  freeAccessUntil?: string | null;
};

type CheckoutModalState =
  | {
      kind: "iframe";
      iframeUrl: string;
    }
  | {
      kind: "stub";
      message: string;
    };

function planCopy(planId: PlanId, locale: "ar" | "en", t: ReturnType<typeof useI18n>["t"]) {
  const limit = PLAN_GENERATION_LIMITS[planId].toLocaleString("en-US");
  if (planId === "free") {
    return {
      name: t.marketing.freeName,
      tag: t.marketing.freeTag,
      features: [
        t.marketing.freeF1,
        t.marketing.freeF2,
        locale === "ar" ? `${limit} توليد كل 48 ساعة` : `${limit} generations / 48 hours`,
        t.marketing.freeF3,
        t.marketing.freeF4,
      ],
    };
  }
  if (planId === "pro") {
    return {
      name: t.marketing.proName,
      tag: t.marketing.proTag,
      features: [
        t.marketing.proF1,
        locale === "ar" ? `${limit} توليد شهريًا` : `${limit} generations / month`,
        t.marketing.proF2,
        t.marketing.proF3,
        t.marketing.proF4,
      ],
    };
  }
  return {
    name: t.marketing.agencyName,
    tag: t.marketing.agencyTag,
    features: [
      t.marketing.agencyF1,
      locale === "ar" ? `${limit} توليد شهريًا` : `${limit} generations / month`,
      t.marketing.agencyF2,
      t.marketing.agencyF3,
      t.marketing.agencyF4,
    ],
  };
}

export function BillingPlansPanel({
  status,
  onStatusChange,
}: {
  status: BillingStatus | null;
  onStatusChange?: () => void;
}) {
  const { t, locale } = useI18n();
  const [interval, setInterval] = React.useState<BillingInterval>("monthly");
  const [loadingPlan, setLoadingPlan] = React.useState<PlanId | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [checkoutModal, setCheckoutModal] = React.useState<CheckoutModalState | null>(null);

  const currentPlan = status?.planId ?? "free";
  const used = status?.generationsUsed ?? 0;
  const limit = status?.generationsLimit ?? PLAN_GENERATION_LIMITS.free;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  // Limited-time free-access period: all plans are free, checkout is disabled.
  const freeAccess = status?.freeAccessUntil ?? null;
  const freeUntilLabel = freeAccess
    ? new Date(freeAccess).toLocaleDateString(
        locale === "ar" ? "ar-EG" : "en-US",
        { day: "numeric", month: "long", year: "numeric" },
      )
    : null;

  React.useEffect(() => {
    if (!checkoutModal || checkoutModal.kind !== "iframe") return;

    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch("/api/billing/status", { cache: "no-store" });
        if (!res.ok) return;

        const next = (await res.json()) as BillingStatus;
        const changed =
          next.planId !== currentPlan || next.billingInterval !== status?.billingInterval;

        if (changed && !cancelled) {
          setCheckoutModal(null);
          setMessage(
            locale === "ar"
              ? "تم تفعيل الاشتراك بنجاح."
              : "Your subscription is now active.",
          );
          onStatusChange?.();
        }
      } catch {
        // Ignore polling noise. The next tick may succeed.
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [checkoutModal, currentPlan, locale, onStatusChange, status?.billingInterval]);

  React.useEffect(() => {
    const paymentState = new URLSearchParams(window.location.search).get("payment");
    if (!paymentState) return;
    const timer = window.setTimeout(() => {
      setMessage(
        paymentState === "success"
          ? locale === "ar" ? "تم الدفع وتفعيل اشتراكك بنجاح." : "Payment received and your subscription is active."
          : locale === "ar" ? "نتحقق من حالة الدفع. ستظهر باقتك بعد تأكيد Paymob." : "We are confirming your payment. Your plan will update after Paymob confirms it.",
      );
    }, 0);
    if (paymentState === "success") onStatusChange?.();
    window.history.replaceState({}, "", window.location.pathname);
    return () => window.clearTimeout(timer);
  }, [locale, onStatusChange]);

  async function startCheckout(planId: Exclude<PlanId, "free">) {
    setMessage(null);
    setLoadingPlan(planId);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, billingInterval: interval }),
      });
      const data = (await res.json()) as {
        error?: string;
        iframeUrl?: string | null;
      };

      if (!res.ok) {
        setMessage(
          data.error ||
            (locale === "ar"
              ? "الدفع عبر Paymob غير جاهز بعد. الباقات معروضة للمراجعة."
              : "Paymob checkout is not ready yet. Plans are shown for review."),
        );
        return;
      }

      if (data.iframeUrl) {
        setCheckoutModal({ kind: "iframe", iframeUrl: data.iframeUrl });
        return;
      }

      setMessage(
        locale === "ar"
          ? "لم يُرجع Paymob رابط الدفع."
          : "Paymob did not return a checkout iframe URL.",
      );
    } catch {
      setMessage(t.common.errorGeneric);
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_start,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_55%)]"
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-primary">
              {locale === "ar" ? "باقتك الحالية" : "Current plan"}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {planCopy(currentPlan, locale, t).name}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {t.marketing.byokNote}
            </p>
          </div>
          <div className="min-w-[14rem] rounded-2xl border border-border/80 bg-background/70 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{locale === "ar" ? "التوليدات (كل 48 ساعة)" : "Generations (per 48 hours)"}</span>
              <span className="tabular-nums text-foreground">
                {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  pct >= 100
                    ? "bg-destructive"
                    : pct >= 80
                      ? "bg-amber-500"
                      : "bg-primary",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {locale === "ar"
                ? "حد المنصة فقط - تكلفة الذكاء الاصطناعي على مفتاحك (BYOK)."
                : "Platform cap only - AI cost stays on your key (BYOK)."}
            </p>
          </div>
        </div>
      </section>

      {freeAccess ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              {locale === "ar"
                ? "الخدمة مجانية بالكامل حاليًا لفترة محدودة"
                : "Everything is completely free for a limited time"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {locale === "ar"
                ? `كل الباقات تعمل الآن بمميزات أعلى باقة (Agency) حتى ${freeUntilLabel} — بدون أي دفع أو اشتراك.`
                : `All plans run with top-tier (Agency) features until ${freeUntilLabel} — no payment or subscription needed.`}
            </p>
          </div>
        </div>
      ) : null}

      <BillingIntervalToggle value={interval} onChange={setInterval} />

      <div className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((planId) => {
          const copy = planCopy(planId, locale, t);
          const highlight = planId === "pro";
          const isCurrent = planId === currentPlan;
          const price = displayMonthlyPrice(planId, interval);
          const annualTotal = PLAN_PRICES_EGP[planId].annual;

          return (
            <div
              key={planId}
              className={cn(
                "relative flex flex-col rounded-3xl border p-5 sm:p-6 transition duration-300",
                highlight
                  ? "border-primary/55 bg-card shadow-[0_24px_50px_-30px_color-mix(in_oklab,var(--primary)_55%,transparent)]"
                  : "border-border/80 bg-card/70 hover:border-border",
                isCurrent && "ring-2 ring-primary/35",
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

              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-tight">
                    {copy.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{copy.tag}</p>
                </div>
                {isCurrent ? (
                  <span className="rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    {locale === "ar" ? "الحالية" : "Current"}
                  </span>
                ) : null}
              </div>

              <div className="mt-6 flex min-h-[3.25rem] items-baseline gap-1.5 overflow-hidden">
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
                    className="font-display inline-block text-[2.2rem] font-semibold tracking-tight"
                  >
                    {price.toLocaleString("en-US")}
                  </motion.span>
                </AnimatePresence>
                <span className="text-sm text-muted-foreground">{t.common.perMonth}</span>
              </div>
              {interval === "annual" && planId !== "free" ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {locale === "ar"
                    ? `يُفوتر ${annualTotal.toLocaleString("en-US")} ج.م سنويًا`
                    : `Billed ${annualTotal.toLocaleString("en-US")} EGP / year`}
                </p>
              ) : (
                <div className="mt-1 h-4" aria-hidden />
              )}

              <ul className="mt-6 flex-1 space-y-2.5 text-sm text-muted-foreground">
                {copy.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {planId === "free" ? (
                <Button
                  variant="outline"
                  className="mt-8 h-11 w-full rounded-xl"
                  disabled={isCurrent}
                  asChild={!isCurrent}
                >
                  {isCurrent ? (
                    <span>{locale === "ar" ? "باقتك الحالية" : "Your current plan"}</span>
                  ) : (
                    <Link href="/dashboard">
                      {locale === "ar" ? "البقاء على المجاني" : "Stay on Free"}
                    </Link>
                  )}
                </Button>
              ) : freeAccess ? (
                // Free-access period: no gateway call at all — the button is
                // disabled. The checkout flow below stays intact for when the
                // promo ends (re-enable by unsetting FREE_ACCESS_UNTIL).
                <Button
                  className="mt-8 h-11 w-full rounded-xl font-semibold"
                  variant={highlight ? "default" : "outline"}
                  disabled
                >
                  {locale === "ar"
                    ? "متاحة مجانًا خلال الفترة الحالية"
                    : "Free during the promo period"}
                </Button>
              ) : (
                <Button
                  className="mt-8 h-11 w-full rounded-xl font-semibold"
                  variant={highlight ? "default" : "outline"}
                  disabled={isCurrent || loadingPlan === planId}
                  onClick={() => startCheckout(planId)}
                >
                  {loadingPlan === planId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isCurrent ? (
                    locale === "ar" ? "باقتك الحالية" : "Your current plan"
                  ) : locale === "ar" ? (
                    `الترقية إلى ${copy.name}`
                  ) : (
                    `Upgrade to ${copy.name}`
                  )}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {message ? (
        <p className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
          {message}
        </p>
      ) : null}

      {checkoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 sm:p-6 backdrop-blur-sm">
          <div className="relative flex h-full max-h-[800px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-background shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="font-semibold text-foreground">
                {locale === "ar" ? "إتمام الدفع" : "Complete Payment"}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCheckoutModal(null)}
                className="h-8 w-8 rounded-full p-0"
              >
                ×
              </Button>
            </div>
            <div className="flex-1 overflow-hidden bg-muted/20">
              {checkoutModal.kind === "iframe" ? (
                <iframe
                  src={checkoutModal.iframeUrl}
                  className="h-full w-full border-0"
                  title="Payment Gateway"
                  allow="payment"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-6">
                  <div className="w-full max-w-lg rounded-3xl border border-dashed border-amber-500/40 bg-amber-500/5 p-6 text-center">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-amber-600">
                      {locale === "ar" ? "نسخة تطوير فقط" : "Development only"}
                    </p>
                    <h4 className="mt-3 font-display text-2xl font-semibold tracking-tight">
                      Paymob stub
                    </h4>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {checkoutModal.message}
                    </p>
                    <p className="mt-4 text-xs text-muted-foreground">
                      {locale === "ar"
                        ? "سيظهر iframe الحقيقي هنا بعد إضافة مفاتيح Paymob."
                        : "The real Paymob iframe appears here once the env vars are set."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
