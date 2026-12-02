"use client";

import Link from "next/link";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-display mt-10 text-xl font-semibold tracking-tight text-foreground first:mt-0">
      {children}
    </h2>
  );
}

function Para({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 text-[0.97rem] leading-[1.85] text-muted-foreground">
      {children}
    </p>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 space-y-2 text-[0.97rem] leading-[1.85] text-muted-foreground">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function TermsPage() {
  const { t: dict } = useI18n();
  const l = dict.legal;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/80 bg-card/50 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo href="/" variant="nav" />
          <Button asChild variant="ghost" size="sm">
            <Link href="/">{dict.common.appName}</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-10 border-b border-border/60 pb-8">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-primary">
              Legal
            </p>
            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {l.termsTitle}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              {l.termsLastUpdated}
            </p>
            <div className="mt-4 rounded-md bg-muted/50 p-4 text-sm text-muted-foreground border border-border/50">
              {l.termsDisclaimer}
            </div>
          </div>

          <section aria-labelledby="acceptance-heading">
            <SectionHeading>{l.terms1Title}</SectionHeading>
            <Para>{l.terms1Text}</Para>
          </section>

          <section aria-labelledby="responsibilities-heading">
            <SectionHeading>{l.terms2Title}</SectionHeading>
            <Para>{l.terms2Text}</Para>
            <BulletList
              items={[
                l.terms2L1,
                l.terms2L2,
                l.terms2L3,
                l.terms2L4,
                l.terms2L5,
                l.terms2L6,
              ]}
            />
          </section>

          <section aria-labelledby="ai-heading">
            <SectionHeading>{l.terms3Title}</SectionHeading>
            <Para>{l.terms3Text1}</Para>
            <Para>{l.terms3Text2}</Para>
          </section>

          <section aria-labelledby="payments-heading">
            <SectionHeading>{l.terms4Title}</SectionHeading>
            <Para>{l.terms4Text1}</Para>
            <BulletList
              items={[
                l.terms4L1,
                l.terms4L2,
                l.terms4L3,
              ]}
            />
            <Para>{l.terms4Text2}</Para>
            <Para>{l.terms4Text3}</Para>
          </section>

          <section aria-labelledby="byok-heading">
            <SectionHeading>{l.terms5Title}</SectionHeading>
            <Para>{l.terms5Text1}</Para>
            <BulletList
              items={[
                l.terms5L1,
                l.terms5L2,
                l.terms5L3,
                l.terms5L4,
                l.terms5L5,
              ]}
            />
          </section>

          <section aria-labelledby="termination-heading">
            <SectionHeading>{l.terms6Title}</SectionHeading>
            <Para>{l.terms6Text1}</Para>
            <Para>{l.terms6Text2}</Para>
          </section>

          <section aria-labelledby="ip-heading">
            <SectionHeading>{l.terms7Title}</SectionHeading>
            <Para>{l.terms7Text1}</Para>
            <Para>{l.terms7Text2}</Para>
            <Para>{l.terms7Text3}</Para>
          </section>

          <section aria-labelledby="liability-heading">
            <SectionHeading>{l.terms8Title}</SectionHeading>
            <Para>{l.terms8Text1}</Para>
            <BulletList
              items={[
                l.terms8L1,
                l.terms8L2,
                l.terms8L3,
                l.terms8L4,
                l.terms8L5,
              ]}
            />
            <Para>{l.terms8Text2}</Para>
          </section>

          <section aria-labelledby="law-heading">
            <SectionHeading>{l.terms9Title}</SectionHeading>
            <Para>{l.terms9Text}</Para>
          </section>

          <section aria-labelledby="contact-heading">
            <SectionHeading>{l.terms10Title}</SectionHeading>
            <Para>{l.terms10Text}</Para>
          </section>
        </article>
      </main>

      <footer className="border-t border-border/80 py-8">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 px-6">
          <Logo href="/" variant="footer" />
          <nav
            aria-label="Legal links"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground"
          >
            <Link href="/terms" className="transition-colors hover:text-foreground">
              {l.termsTitle}
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              {l.privacyTitle}
            </Link>
            <Link href="/refund-policy" className="transition-colors hover:text-foreground">
              {l.refundTitle}
            </Link>
            <Link href="/contact" className="transition-colors hover:text-foreground">
              {l.contactTitle}
            </Link>
          </nav>
          <p className="text-center text-xs text-muted-foreground">
            {dict.common.appName} — {dict.common.tagline}
          </p>
        </div>
      </footer>
    </div>
  );
}
