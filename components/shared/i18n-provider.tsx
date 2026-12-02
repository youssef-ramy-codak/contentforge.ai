"use client";

import * as React from "react";
import { useUiStore } from "@/stores/ui-store";
import { getDictionary, isRtl, type Dictionary, type Locale } from "@/lib/i18n/dictionaries";

type I18nContextValue = {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: Dictionary;
  setLocale: (locale: Locale) => void;
};

const I18nContext = React.createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true);
  }, []);

  const locale = (hydrated ? language : "ar") as Locale;
  const dir: "ltr" | "rtl" = isRtl(locale) ? "rtl" : "ltr";
  const t = getDictionary(locale);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    document.documentElement.dataset.locale = locale;
  }, [locale, dir]);

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      t,
      setLocale: (next: Locale) => setLanguage(next),
    }),
    [locale, dir, t, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = React.useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
