"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/#features", key: "features" as const },
  { href: "/#pricing", key: "pricing" as const },
  { href: "/contact", key: "contact" as const },
];

export function MarketingNavbar() {
  const { t, dir } = useI18n();
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const slideFrom = dir === "rtl" ? "100%" : "-100%";

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b transition-[background-color,box-shadow,border-color] duration-300",
          scrolled
            ? "border-border/80 bg-background/90 shadow-sm backdrop-blur-xl"
            : "border-border/50 bg-background/95 backdrop-blur-md",
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
              >
                {t.common[item.key]}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher />
            <ThemeToggle />
            <Link
              href="/login"
              className="px-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            >
              {t.common.logIn}
            </Link>
            <Button asChild size="sm" className="h-9 rounded-lg px-4 font-semibold">
              <Link href="/signup">{t.common.getStarted}</Link>
            </Button>
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10 rounded-xl"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="mobile-nav-drawer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open ? (
          <div className="fixed inset-0 z-[60] md:hidden" id="mobile-nav-drawer">
            <motion.button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-foreground/20 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              className="absolute inset-y-0 start-0 flex w-[min(20rem,88vw)] flex-col border-e border-border bg-background shadow-2xl"
              initial={{ x: slideFrom }}
              animate={{ x: 0 }}
              exit={{ x: slideFrom }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-4">
                <Logo />
                <Button type="button" variant="ghost" size="icon" onClick={close}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <nav className="flex flex-1 flex-col gap-1 p-3">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    className="rounded-xl px-3 py-3 text-[0.95rem] font-medium hover:bg-muted"
                  >
                    {t.common[item.key]}
                  </Link>
                ))}
              </nav>
              <div className="space-y-2 border-t border-border p-4">
                <div className="mb-2 flex items-center gap-1">
                  <LanguageSwitcher />
                  <ThemeToggle />
                </div>
                <Button asChild variant="outline" className="w-full rounded-xl">
                  <Link href="/login" onClick={close}>
                    {t.common.logIn}
                  </Link>
                </Button>
                <Button asChild className="w-full rounded-xl">
                  <Link href="/signup" onClick={close} className="inline-flex gap-1.5">
                    {t.common.getStarted}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
