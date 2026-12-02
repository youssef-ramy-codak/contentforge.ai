"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquareWarning } from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  PLAN_GENERATION_LIMITS,
  USAGE_WARNING_RATIO,
  type PlanId,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

type StatusPayload = {
  planId?: PlanId;
  generationsUsed?: number;
  generationsLimit?: number;
};

/**
 * Replaces the inert notification bell.
 * Only appears when the user is near (or over) the monthly generation cap.
 */
export function UsageAlertButton() {
  const { locale } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [used, setUsed] = React.useState(0);
  const [limit, setLimit] = React.useState(PLAN_GENERATION_LIMITS.free);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/billing/status");
        if (!res.ok) return;
        const data = (await res.json()) as StatusPayload;
        const nextUsed = data.generationsUsed ?? 0;
        const nextLimit = data.generationsLimit ?? PLAN_GENERATION_LIMITS.free;
        if (cancelled) return;
        setUsed(nextUsed);
        setLimit(nextLimit);
        setVisible(nextLimit > 0 && nextUsed / nextLimit >= USAGE_WARNING_RATIO);
      } catch {
        // ignore — keep hidden
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible) return null;

  const pct = Math.min(100, Math.round((used / limit) * 100));
  const over = used >= limit;

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(
          "relative rounded-full",
          over ? "text-destructive" : "text-amber-600 dark:text-amber-400",
        )}
        aria-label={locale === "ar" ? "تنبيه حد التوليد" : "Generation limit alert"}
        onClick={() => setOpen((v) => !v)}
      >
        <MessageSquareWarning className="h-4 w-4" />
        <span
          className={cn(
            "absolute end-1.5 top-1.5 h-2 w-2 rounded-full",
            over ? "bg-destructive" : "bg-amber-500",
          )}
        />
      </Button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div className="absolute end-0 top-full z-50 mt-2 w-72 rounded-2xl border border-border bg-card p-4 shadow-xl">
            <p className="text-sm font-semibold tracking-tight">
              {over
                ? locale === "ar"
                  ? "وصلت لحد التوليدات الشهري"
                  : "Monthly generation limit reached"
                : locale === "ar"
                  ? "اقتربت من حد التوليدات"
                  : "Approaching generation limit"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {used.toLocaleString()} / {limit.toLocaleString()} · {pct}%
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  over ? "bg-destructive" : "bg-amber-500",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            <Button asChild className="mt-4 h-9 w-full rounded-xl text-sm" onClick={() => setOpen(false)}>
              <Link href="/dashboard/billing">
                {locale === "ar" ? "ترقية الباقة" : "Upgrade plan"}
              </Link>
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
