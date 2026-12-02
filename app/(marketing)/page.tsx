"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { ArrowRight, Clapperboard, Film, Gift, MessageSquareText, Play } from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { RevealItem, Stagger, StaggerItem } from "@/components/marketing/reveal";
import { HeroStudioMockup } from "@/components/marketing/hero-mockup";
import { Testimonials } from "@/components/marketing/testimonials";
import { PLAN_GENERATION_LIMITS, PLAN_PRICES_EGP } from "@/lib/plans";

function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = "start",
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "start" | "center";
}) {
  return (
    <RevealItem
      className={
        align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"
      }
    >
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-primary">
        {eyebrow}
      </p>
      <h2 className="font-display mt-3 text-[1.65rem] font-semibold leading-[1.2] tracking-tight text-foreground sm:text-[2.25rem] sm:leading-[1.15]">
        {title}
      </h2>
      {subtitle ? (
        <p className="mt-3 text-[0.95rem] leading-[1.85] text-muted-foreground sm:mt-4 sm:text-[1rem] sm:leading-[1.8]">
          {subtitle}
        </p>
      ) : null}
    </RevealItem>
  );
}

export default function HomePage() {
  const { t, locale } = useI18n();
  const [annual, setAnnual] = React.useState(false);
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

  const genLabel = (limit: number, planId: "free" | "pro" | "agency") => {
    const n = limit.toLocaleString("en-US");
    if (planId === "free") {
      return locale === "ar" ? `${n} توليد كل 48 ساعة` : `${n} generations / 48 hours`;
    }
    return locale === "ar" ? `${n} توليد شهريًا` : `${n} generations / month`;
  };

  const plans = [
    {
      id: "free",
      name: t.marketing.freeName,
      tag: t.marketing.freeTag,
      monthly: 0,
      annual: 0,
      highlight: false,
      features: [
        t.marketing.freeF1,
        t.marketing.freeF2,
        genLabel(PLAN_GENERATION_LIMITS.free, "free"),
        t.marketing.freeF3,
        t.marketing.freeF4,
      ],
    },
    {
      id: "pro",
      name: t.marketing.proName,
      tag: t.marketing.proTag,
      monthly: PLAN_PRICES_EGP.pro.monthly,
      annual: PLAN_PRICES_EGP.pro.annual,
      highlight: true,
      features: [
        t.marketing.proF1,
        genLabel(PLAN_GENERATION_LIMITS.pro, "pro"),
        t.marketing.proF2,
        t.marketing.proF3,
        t.marketing.proF4,
      ],
    },
    {
      id: "agency",
      name: t.marketing.agencyName,
      tag: t.marketing.agencyTag,
      monthly: PLAN_PRICES_EGP.agency.monthly,
      annual: PLAN_PRICES_EGP.agency.annual,
      highlight: false,
      features: [
        t.marketing.agencyF1,
        genLabel(PLAN_GENERATION_LIMITS.agency, "agency"),
        t.marketing.agencyF2,
        t.marketing.agencyF3,
        t.marketing.agencyF4,
      ],
    },
  ] as const;

  const tools = [
    {
      title: t.nav.shortVideo,
      body: t.marketing.shortBody,
      icon: Clapperboard,
    },
    {
      title: t.nav.longVideo,
      body: t.marketing.longBody,
      icon: Film,
    },
    {
      title: t.nav.socialPost,
      body: t.marketing.socialBody,
      icon: MessageSquareText,
    },
  ];

  const legalLinks = [
    { href: "/terms", label: locale === "ar" ? "الشروط" : "Terms" },
    { href: "/privacy", label: locale === "ar" ? "الخصوصية" : "Privacy" },
    {
      href: "/refund-policy",
      label: locale === "ar" ? "سياسة الاسترداد" : "Refund policy",
    },
    { href: "/contact", label: locale === "ar" ? "تواصل معنا" : "Contact" },
  ] as const;

  return (
    <main className="relative flex flex-1 flex-col overflow-x-hidden">
      {/* Hero */}
      <section className="relative overflow-hidden bg-background">
        {/* Mobile: copy inside the studio box, CTAs below */}
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:hidden">
          <HeroStudioMockup mode="content" />
          <div className="mx-auto mt-5 flex w-full max-w-lg flex-col gap-2.5">
            <Button
              asChild
              size="lg"
              className="h-11 w-full rounded-xl text-[0.9rem] font-semibold shadow-[0_12px_28px_-14px_color-mix(in_oklab,var(--primary)_70%,transparent)]"
            >
              <Link href="/signup" className="inline-flex items-center justify-center gap-2">
                {t.marketing.startCreating}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="h-11 w-full rounded-xl border-border bg-card text-[0.9rem] font-semibold"
            >
              <a href="#workflow" className="inline-flex items-center justify-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-border">
                  <Play className="h-2.5 w-2.5 fill-current" />
                </span>
                {t.marketing.seeWorkflow}
              </a>
            </Button>
          </div>
        </div>

        {/* Desktop: split layout like the reference */}
        <div className="relative z-10 mx-auto hidden w-full max-w-6xl items-center gap-16 px-6 py-20 lg:grid lg:grid-cols-2">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-[0.8rem] text-muted-foreground shadow-sm"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {t.marketing.heroBadge}
            </motion.div>

            <motion.h1
              className="mt-6 max-w-[14ch] text-[3.2rem] font-bold leading-[1.12] tracking-tight text-foreground"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              {t.marketing.heroTitleLead}{" "}
              <span className="text-primary">{t.marketing.heroTitleAccent}</span>
            </motion.h1>

            <motion.p
              className="mt-5 max-w-xl text-[1.08rem] leading-[1.75] text-muted-foreground"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.6 }}
            >
              {t.marketing.heroSubtitle}
            </motion.p>

            <motion.div
              className="mt-8 flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.55 }}
            >
              <Button
                asChild
                size="lg"
                className="h-12 rounded-xl px-6 text-[0.95rem] font-semibold shadow-[0_14px_30px_-14px_color-mix(in_oklab,var(--primary)_70%,transparent)]"
              >
                <Link href="/signup" className="inline-flex items-center gap-2">
                  {t.marketing.startCreating}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 rounded-xl border-border bg-card px-6 text-[0.95rem] font-semibold hover:bg-muted/60"
              >
                <a href="#workflow" className="inline-flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border">
                    <Play className="h-3 w-3 fill-current" />
                  </span>
                  {t.marketing.seeWorkflow}
                </a>
              </Button>
            </motion.div>
          </div>

          <HeroStudioMockup mode="visual" />
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="relative scroll-mt-20 border-t border-border/80 py-16 sm:py-24"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--card)_70%,transparent),transparent_40%)]"
        />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeader
            eyebrow={t.marketing.featuresEyebrow}
            title={t.marketing.featuresTitle}
            subtitle={t.marketing.featuresSubtitle}
          />
          <Stagger className="mt-10 grid gap-4 sm:mt-14 sm:gap-5 md:grid-cols-3">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <StaggerItem key={tool.title}>
                  <article className="group h-full rounded-2xl border border-border/80 bg-card/60 p-6 transition duration-300 hover:-translate-y-1 hover:border-primary/35 hover:bg-card">
                    <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary transition group-hover:bg-primary/18">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-xl font-semibold tracking-tight">
                      {tool.title}
                    </h3>
                    <p className="mt-3 text-[0.95rem] leading-[1.8] text-muted-foreground">
                      {tool.body}
                    </p>
                  </article>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* Testimonials */}
      <Testimonials />

      {/* Workflow */}
      <section id="workflow" className="scroll-mt-20 border-t border-border/80 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeader
            eyebrow={t.marketing.workflowEyebrow}
            title={t.marketing.workflowTitle}
            subtitle={t.marketing.workflowSubtitle}
          />
          <Stagger className="relative mt-10 grid gap-5 sm:mt-16 sm:gap-8 md:grid-cols-3 md:gap-6">
            <div
              aria-hidden
              className="pointer-events-none absolute top-10 start-[16%] end-[16%] hidden h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent md:block"
            />
            {[
              {
                n: "01",
                title: t.marketing.step1Title,
                body: t.marketing.step1Body,
              },
              {
                n: "02",
                title: t.marketing.step2Title,
                body: t.marketing.step2Body,
              },
              {
                n: "03",
                title: t.marketing.step3Title,
                body: t.marketing.step3Body,
              },
            ].map((s) => (
              <StaggerItem key={s.n}>
                <div className="relative rounded-2xl border border-border/70 bg-background/50 p-6 backdrop-blur-sm">
                  <span className="font-display inline-flex h-10 w-10 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-sm font-semibold tracking-wider text-primary">
                    {s.n}
                  </span>
                  <h3 className="font-display mt-5 text-xl font-semibold tracking-tight">
                    {s.title}
                  </h3>
                  <p className="mt-3 text-[0.95rem] leading-[1.8] text-muted-foreground">
                    {s.body}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="relative scroll-mt-20 border-t border-border/80 py-16 sm:py-24"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_color-mix(in_oklab,var(--primary)_10%,transparent),_transparent_65%)]"
        />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeader
            eyebrow={t.marketing.pricingEyebrow}
            title={t.marketing.pricingTitle}
            subtitle={t.marketing.pricingSubtitle}
            align="center"
          />
          {freeAccessUntil ? (
            <RevealItem className="mx-auto mt-6 flex max-w-xl items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-start" delay={0.05}>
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
            </RevealItem>
          ) : null}
          <RevealItem className="mt-8 flex flex-col items-center gap-3" delay={0.1}>
            <LayoutGroup id="billing-cycle">
              <div
                role="tablist"
                aria-label="Billing cycle"
                className="relative inline-flex items-center rounded-full border border-border/90 bg-muted/40 p-1 shadow-[inset_0_1px_0_color-mix(in_oklab,white_6%,transparent)] backdrop-blur-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!annual}
                  onClick={() => setAnnual(false)}
                  className="relative rounded-full px-5 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {!annual ? (
                    <motion.span
                      layoutId="billing-pill"
                      className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--primary)_80%,transparent)]"
                      transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.85 }}
                    />
                  ) : null}
                  <span
                    className={`relative z-10 transition-colors duration-200 ${
                      !annual ? "text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {t.common.monthly}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={annual}
                  onClick={() => setAnnual(true)}
                  className="relative rounded-full px-5 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {annual ? (
                    <motion.span
                      layoutId="billing-pill"
                      className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--primary)_80%,transparent)]"
                      transition={{ type: "spring", stiffness: 380, damping: 28, mass: 0.85 }}
                    />
                  ) : null}
                  <span
                    className={`relative z-10 transition-colors duration-200 ${
                      annual ? "text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {t.common.annual}
                  </span>
                </button>
              </div>
            </LayoutGroup>
            <div className="relative h-5 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {annual ? (
                  <motion.p
                    key="save"
                    initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="text-xs font-medium tracking-wide text-primary"
                  >
                    {t.common.saveAnnual}
                  </motion.p>
                ) : null}
              </AnimatePresence>
            </div>
          </RevealItem>

          <Stagger className="mt-8 grid gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
            {plans.map((plan) => {
              const price = annual
                ? Math.round(plan.annual / 12)
                : plan.monthly;
              return (
                <StaggerItem key={plan.id}>
                  <div
                    className={`flex h-full flex-col rounded-2xl border p-5 sm:p-7 transition duration-300 hover:-translate-y-1 ${
                      plan.highlight
                        ? "border-primary/60 bg-card shadow-[0_20px_50px_-28px_color-mix(in_oklab,var(--primary)_55%,transparent)]"
                        : "border-border/80 bg-card/50 hover:border-border"
                    }`}
                  >
                    {plan.highlight ? (
                      <p className="mb-3 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-primary">
                        {t.common.mostPopular}
                      </p>
                    ) : (
                      <div className="mb-3 h-[1.05rem]" aria-hidden />
                    )}
                    <h3 className="font-display text-2xl font-semibold tracking-tight">
                      {plan.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {plan.tag}
                    </p>
                    <div className="mt-6 flex min-h-[3rem] items-baseline gap-1.5 overflow-hidden">
                      {freeAccessUntil && plan.id !== "free" ? (
                        <>
                          <span className="text-base font-medium text-muted-foreground line-through decoration-2">
                            {t.common.currency} {price.toLocaleString()}
                          </span>
                          <span className="font-display inline-block text-[2.35rem] font-semibold tracking-tight text-emerald-600 dark:text-emerald-400 sm:text-4xl">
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
                              key={`${plan.id}-${annual ? "y" : "m"}`}
                              initial={{ opacity: 0, y: 18, scale: 0.92, filter: "blur(6px)" }}
                              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                              exit={{ opacity: 0, y: -14, scale: 0.96, filter: "blur(6px)" }}
                              transition={{
                                type: "spring",
                                stiffness: 320,
                                damping: 26,
                                mass: 0.7,
                              }}
                              className="font-display inline-block origin-bottom text-[2.35rem] font-semibold tracking-tight sm:text-4xl"
                            >
                              {price.toLocaleString()}
                            </motion.span>
                          </AnimatePresence>
                          <span className="text-sm text-muted-foreground">
                            {t.common.perMonth}
                          </span>
                        </>
                      )}
                    </div>
                    <ul className="mt-7 flex-1 space-y-3 text-[0.92rem] leading-relaxed text-muted-foreground">
                      {plan.features.map((f) => (
                        <li key={f} className="flex gap-2.5">
                          <span className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      asChild
                      className="mt-8 w-full"
                      variant={plan.highlight ? "default" : "outline"}
                    >
                      <Link href="/signup">{t.common.getStarted}</Link>
                    </Button>
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
          <RevealItem className="mx-auto mt-9 max-w-2xl text-center" delay={0.15}>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t.marketing.byokNote}
            </p>
          </RevealItem>
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden border-t border-border/80 py-16 sm:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--primary)_16%,transparent),_transparent_60%),linear-gradient(180deg,color-mix(in_oklab,var(--secondary)_30%,var(--background)),var(--background))]"
        />
        <RevealItem className="relative z-10 mx-auto max-w-2xl px-4 text-center sm:px-6">
          <h2 className="font-display text-[1.65rem] font-semibold leading-[1.2] tracking-tight text-foreground sm:text-[2.2rem]">
            {t.marketing.ctaTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[0.95rem] leading-[1.85] text-muted-foreground sm:mt-4 sm:text-[1rem] sm:leading-[1.8]">
            {t.marketing.ctaSubtitle}
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:justify-center">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/signup">{t.common.getStarted}</Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/login">{t.common.logIn}</Link>
            </Button>
          </div>
        </RevealItem>
      </section>

      <footer className="border-t border-border/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6">
          <Logo href="/" variant="footer" />
          <p className="text-center text-xs tracking-wide text-muted-foreground">
            {t.marketing.footerNote}
          </p>
          <nav
            aria-label={locale === "ar" ? "روابط قانونية" : "Legal links"}
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground"
          >
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </main>
  );
}
