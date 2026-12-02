"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clapperboard,
  CreditCard,
  Film,
  KeyRound,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { PLAN_GENERATION_LIMITS, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

export default function DashboardHomePage() {
  const { t, locale } = useI18n();
  const [planId, setPlanId] = React.useState<PlanId>("free");
  const [used, setUsed] = React.useState(0);
  const [limit, setLimit] = React.useState(PLAN_GENERATION_LIMITS.free);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/billing/status");
        if (!res.ok) return;
        const data = (await res.json()) as {
          planId?: PlanId;
          generationsUsed?: number;
          generationsLimit?: number;
        };
        if (cancelled) return;
        setPlanId(data.planId ?? "free");
        setUsed(data.generationsUsed ?? 0);
        setLimit(data.generationsLimit ?? PLAN_GENERATION_LIMITS.free);
      } catch {
        // keep defaults
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const planLabel =
    planId === "pro"
      ? t.marketing.proName
      : planId === "agency"
        ? t.marketing.agencyName
        : t.marketing.freeName;

  const tools = [
    {
      href: "/dashboard/tools/short-video-script",
      title: t.nav.shortVideo,
      body: t.marketing.shortBody,
      icon: Clapperboard,
    },
    {
      href: "/dashboard/tools/long-video-script",
      title: t.nav.longVideo,
      body: t.marketing.longBody,
      icon: Film,
    },
    {
      href: "/dashboard/tools/social-post",
      title: t.nav.socialPost,
      body: t.marketing.socialBody,
      icon: MessageSquareText,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="mx-auto max-w-6xl space-y-10"
    >
      <section className="relative overflow-hidden rounded-3xl border border-border/50 bg-background/50 p-6 shadow-sm backdrop-blur-xl sm:p-8 lg:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--primary)_25%,transparent),transparent_60%)]"
        />
        <div className="relative z-10 flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="mt-5 font-display text-[2.2rem] font-bold leading-[1.1] tracking-tight sm:text-[3rem]">
              {locale === "ar" ? "استوديو المحتوى جاهز للشغل." : "Your content studio is ready."}
            </h1>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild className="h-12 rounded-full px-7 font-bold shadow-[0_8px_20px_-8px_color-mix(in_oklab,var(--primary)_80%,transparent)] transition-all hover:scale-[1.02]">
                <Link href="/dashboard/tools/short-video-script" className="inline-flex gap-2">
                  {locale === "ar" ? "ابدأ سكربت قصير" : "Start a short script"}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          <Link
            href="/dashboard/billing"
            className="group w-full max-w-sm rounded-3xl border border-border/50 bg-background/40 p-6 backdrop-blur-md transition-all duration-300 hover:border-primary/40 hover:bg-background/60 hover:shadow-[0_12px_40px_-16px_color-mix(in_oklab,var(--primary)_40%,transparent)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground/80">
                  {locale === "ar" ? "الباقة الحالية" : "Current Plan"}
                </p>
                <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-foreground">
                  {planLabel}
                </p>
              </div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-[1rem] bg-primary/10 text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-[0_8px_20px_-8px_var(--primary)]">
                <CreditCard className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-6 flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>{locale === "ar" ? "التوليدات" : "Generations"}</span>
              <span className="tabular-nums text-foreground">
                {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
              </span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700 ease-out",
                  pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-primary shadow-[0_0_10px_var(--primary)]",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-4 flex items-center text-xs font-bold text-primary transition-transform group-hover:translate-x-1">
              {locale === "ar" ? "إدارة الباقات ←" : "Manage plans →"}
            </div>
          </Link>
        </div>
      </section>

      <motion.section
        initial="hidden"
        animate="show"
        variants={{
          hidden: { opacity: 0 },
          show: {
            opacity: 1,
            transition: { staggerChildren: 0.1 },
          },
        }}
        className="grid gap-5 md:grid-cols-3"
      >
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <motion.div
              key={tool.href}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
              }}
            >
              <Link
                href={tool.href}
                className="group relative block h-full overflow-hidden rounded-[1.5rem] border border-border/50 bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_24px_50px_-24px_color-mix(in_oklab,var(--primary)_40%,transparent)]"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                <span className="relative z-10 inline-flex h-12 w-12 items-center justify-center rounded-[1rem] bg-primary/10 text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-[0_8px_20px_-8px_var(--primary)]">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="relative z-10 mt-5 font-display text-xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                  {tool.title}
                </h2>
                <p className="relative z-10 mt-2.5 line-clamp-3 text-[0.92rem] leading-relaxed text-muted-foreground/90">
                  {tool.body}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </motion.section>
    </motion.div>
  );
}
