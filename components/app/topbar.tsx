"use client";
import Link from "next/link";
import { Key } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { UserMenu } from "@/components/app/user-menu";
import { UsageAlertButton } from "@/components/app/usage-alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/shared/i18n-provider";
import { UpgradeBadge } from "@/components/shared/upgrade-badge";
import { Logo } from "@/components/shared/logo";

export function AppTopbar({
  onMenuClick,
}: {
  onMenuClick?: () => void;
}) {
  const { locale } = useI18n();
  return (
    <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-border/80 bg-background/80 px-4 backdrop-blur-xl sm:h-16 lg:px-8">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full lg:hidden"
          onClick={onMenuClick}
          aria-label="Menu"
        >
          <span className="text-lg">☰</span>
        </Button>
        {/* Logo — icon only on mobile, full wordmark hidden on lg (sidebar has it) */}
        <Logo href="/dashboard" variant="nav" showWordmark={false} className="lg:hidden" />
        <Logo href="/dashboard" variant="nav" showWordmark className="hidden lg:inline-flex" />
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <Button
          asChild
          variant="secondary"
          className="h-9 rounded-full bg-secondary/80 font-semibold text-primary hover:bg-secondary sm:h-10 sm:px-5"
        >
          <Link href="/dashboard/setup-guide" className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            <span className="hidden sm:inline">
              {locale === "ar" ? "ازاي تشغل الأداة؟" : "How to use the tool?"}
            </span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          <UpgradeBadge />
          <ThemeToggle />
          <UsageAlertButton />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}