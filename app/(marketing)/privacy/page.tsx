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

export default function PrivacyPage() {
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
              {l.privacyTitle}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              {l.privacyLastUpdated}
            </p>
            <div className="mt-4 rounded-md bg-muted/50 p-4 text-sm text-muted-foreground border border-border/50">
              {l.privacyDisclaimer}
            </div>
          </div>

          <section aria-labelledby="intro-heading">
            <SectionHeading>{l.privacy1Title}</SectionHeading>
            <Para>{l.privacy1Text1}</Para>
            <Para>{l.privacy1Text2}</Para>
          </section>

          <section aria-labelledby="collect-heading">
            <SectionHeading>{l.privacy2Title}</SectionHeading>
            <Para>{l.privacy2Text1}</Para>
            <BulletList
              items={[
                l.privacy2L1,
                l.privacy2L2,
                l.privacy2L3,
                l.privacy2L4,
                l.privacy2L5,
              ]}
            />
          </section>

          <section aria-labelledby="auth-heading">
            <SectionHeading>{l.privacy3Title}</SectionHeading>
            <Para>{l.privacy3Text1}</Para>
            <Para>{l.privacy3Text2}</Para>
          </section>

          <section aria-labelledby="providers-heading">
            <SectionHeading>{l.privacy4Title}</SectionHeading>
            <Para>{l.privacy4Text1}</Para>
            <BulletList
              items={[
                l.privacy4L1,
                l.privacy4L2,
                l.privacy4L3,
                l.privacy4L4,
                l.privacy4L5,
                l.privacy4L6,
                l.privacy4L7,
                l.privacy4L8,
                l.privacy4L9,
              ]}
            />
            <Para>{l.privacy4Text2}</Para>
          </section>

          <section aria-labelledby="api-heading">
            <SectionHeading>{l.privacy5Title}</SectionHeading>
            <Para>{l.privacy5Text1}</Para>
            <Para>{l.privacy5Text2}</Para>
          </section>

          <section aria-labelledby="cookies-heading">
            <SectionHeading>{l.privacy6Title}</SectionHeading>
            <Para>{l.privacy6Text1}</Para>
            <BulletList
              items={[
                l.privacy6L1,
                l.privacy6L2,
                l.privacy6L3,
              ]}
            />
            <Para>{l.privacy6Text2}</Para>
          </section>

          <section aria-labelledby="storage-heading">
            <SectionHeading>{l.privacy7Title}</SectionHeading>
            <Para>{l.privacy7Text1}</Para>
            <Para>{l.privacy7Text2}</Para>
          </section>

          <section aria-labelledby="security-heading">
            <SectionHeading>{l.privacy8Title}</SectionHeading>
            <Para>{l.privacy8Text1}</Para>
            <BulletList
              items={[
                l.privacy8L1,
                l.privacy8L2,
                l.privacy8L3,
                l.privacy8L4,
                l.privacy8L5,
              ]}
            />
            <Para>{l.privacy8Text2}</Para>
          </section>

          <section aria-labelledby="nosale-heading">
            <SectionHeading>{l.privacy9Title}</SectionHeading>
            <Para>{l.privacy9Text1}</Para>
            <BulletList
              items={[
                l.privacy9L1,
                l.privacy9L2,
                l.privacy9L3,
                l.privacy9L4,
              ]}
            />
          </section>

          <section aria-labelledby="rights-heading">
            <SectionHeading>{l.privacy10Title}</SectionHeading>
            <Para>{l.privacy10Text1}</Para>
            <BulletList
              items={[
                l.privacy10L1,
                l.privacy10L2,
                l.privacy10L3,
                l.privacy10L4,
                l.privacy10L5,
              ]}
            />
            <Para>{l.privacy10Text2}</Para>
          </section>

          <section aria-labelledby="contact-heading">
            <SectionHeading>{l.privacy11Title}</SectionHeading>
            <Para>{l.privacy11Text}</Para>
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
