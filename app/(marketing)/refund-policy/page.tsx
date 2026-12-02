"use client";

import * as React from "react";
import Link from "next/link";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

export default function RefundPolicyPage() {
  const { t, locale, dir } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/80 bg-card/50 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo href="/" variant="nav" />
          <Button asChild variant="ghost" size="sm">
            <Link href="/">{locale === "ar" ? "الرئيسية" : "Home"}</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {t.legal.refundTitle}
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">{t.legal.refundIntro}</p>

          <div className="mt-10 space-y-8">
            <section>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {t.legal.refundModel}
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t.legal.refundModelText}
              </p>
            </section>

            <section>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {t.legal.refundCancellation}
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t.legal.refundCancellationText}
              </p>
            </section>

            <section>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {t.legal.refundByok}
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t.legal.refundByokText}
              </p>
            </section>

            <section>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {t.legal.refundBillingErrors}
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t.legal.refundBillingErrorsText}
              </p>
            </section>

            <section>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {t.legal.refundTurnaround}
              </h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t.legal.refundTurnaroundText}
              </p>
            </section>
          </div>
        </article>
      </main>

      <footer className="border-t border-border/80 py-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 px-6">
          <Logo href="/" variant="footer" />
          <p className="text-center text-xs text-muted-foreground">
            {t.marketing.footerNote}
          </p>
        </div>
      </footer>
    </div>
  );
}
