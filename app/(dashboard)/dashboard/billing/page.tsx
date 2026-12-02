"use client";

import * as React from "react";
import { useI18n } from "@/components/shared/i18n-provider";
import { BillingPlansPanel } from "@/components/billing/billing-plans-panel";
import type { BillingInterval, PlanId } from "@/lib/plans";

type Status = {
  planId: PlanId;
  billingInterval: BillingInterval | null;
  generationsUsed: number;
  generationsLimit: number;
  /** ISO deadline of the limited-time free-access period (null = paid mode). */
  freeAccessUntil?: string | null;
};

export default function BillingPage() {
  const { t, locale } = useI18n();
  const [status, setStatus] = React.useState<Status | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status");
      if (!res.ok) return;
      setStatus((await res.json()) as Status);
    } catch {
      // keep null — panel still shows Free defaults
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {t.common.billing}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">
          {locale === "ar"
            ? "اشتراك المنصة فقط — استهلاك الذكاء الاصطناعي دائماً على مفتاحك (BYOK) في كل الباقات."
            : "Platform subscription only — AI usage is always BYOK on every plan."}
        </p>
      </header>

      <BillingPlansPanel status={status} onStatusChange={load} />
    </div>
  );
}
