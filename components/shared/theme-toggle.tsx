"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useI18n } from "@/components/shared/i18n-provider";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const setUiTheme = useUiStore((s) => s.setTheme);
  const { t, locale } = useI18n();
  const [mounted, setMounted] = React.useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  React.useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  function toggle() {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    setUiTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.common.theme}
      title={
        locale === "ar"
          ? isDark
            ? "الوضع الفاتح"
            : "الوضع الداكن"
          : isDark
            ? "Light mode"
            : "Dark mode"
      }
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/80 bg-card text-foreground shadow-sm transition hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="moon"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ y: -22, opacity: 0, rotate: -40, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
            exit={{ y: 22, opacity: 0, rotate: 25, scale: 0.75 }}
            transition={{ type: "spring", stiffness: 420, damping: 26, mass: 0.7 }}
          >
            <Moon className="h-4 w-4 text-primary" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            className="absolute inset-0 flex items-center justify-center"
            initial={{ y: -22, opacity: 0, rotate: -50, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
            exit={{ y: 22, opacity: 0, rotate: 35, scale: 0.75 }}
            transition={{ type: "spring", stiffness: 420, damping: 26, mass: 0.7 }}
          >
            <Sun className="h-4 w-4 text-primary" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
