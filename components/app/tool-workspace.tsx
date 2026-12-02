"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Copy,
  KeyRound,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/app/copy-button";
import { FavoriteButton } from "@/components/app/favorite-button";
import { ShareMenu } from "@/components/app/share-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/components/shared/i18n-provider";
import { OUTPUT_LANGUAGE_LABELS } from "@/prompts/base/language-rules";
import type { OutputLanguage } from "@/lib/constants";
import { cn } from "@/lib/utils";

const languages = Object.entries(OUTPUT_LANGUAGE_LABELS) as [
  OutputLanguage,
  string,
][];

// Context so child components (NicheToTitlesFlow) can read workspace state
// without needing props to be cloned through the ToolWorkspace children API.
const ToolWorkspaceCtx = React.createContext<{ hasProviders: boolean }>({
  hasProviders: false,
});

export function useToolWorkspace() {
  return React.useContext(ToolWorkspaceCtx);
}

type SafeProvider = {
  id: string;
  provider: string;
  key_last4: string;
  is_default: boolean;
  default_model: string | null;
  status: string;
};

type ProviderModel = {
  id: string;
  label: string;
  contextWindow?: number;
};

export type GenerateResponse = {
  conversationId: string;
  content: string;
  provider: string;
  model: string;
  error?: string;
};

export function ToolWorkspace({
  toolType,
  title,
  subtitle,
  children,
  getSettings,
  onProviderChange,
  onModelChange,
  externalTopic,
  onResult,
  externalResult,
  externalLoading,
}: {
  toolType: "social_post" | "short_video_script" | "long_video_script";
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  getSettings: () => Record<string, unknown>;
  onProviderChange?: (providerId: string) => void;
  onModelChange?: (model: string) => void;
  externalTopic?: { topic: string; niche: string; selectedTitle: string };
  onResult?: (result: GenerateResponse) => void;
  externalResult?: GenerateResponse | null;
  externalLoading?: boolean;
}) {
  const { t, locale } = useI18n();
  const [internalLoading, setInternalLoading] = React.useState(false);
  const [internalResult, setInternalResult] = React.useState<GenerateResponse | null>(null);
  const loading = externalLoading !== undefined ? externalLoading : internalLoading;
  const result = externalResult !== undefined ? externalResult : internalResult;
  const [providers, setProviders] = React.useState<SafeProvider[]>([]);
  const [providerId, setProviderId] = React.useState("");
  const [models, setModels] = React.useState<ProviderModel[]>([]);
  const [model, setModel] = React.useState("");
  const [modelsLoading, setModelsLoading] = React.useState(false);
  const [modelQuery, setModelQuery] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/providers");
      const json = (await res.json()) as {
        providers?: SafeProvider[];
        error?: string;
      };
      if (!res.ok || cancelled) return;
      const list = (json.providers ?? []).filter((p) => p.status !== "invalid");
      setProviders(list);
      const preferred =
        list.find((p) => p.is_default)?.id ?? list[0]?.id ?? "";
      setProviderId(preferred);
      onProviderChange?.(preferred);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!providerId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModels([]);
      setModel("");
      return;
    }
    let cancelled = false;
    (async () => {
      setModelsLoading(true);
      try {
        const res = await fetch(
          `/api/providers/models?providerId=${encodeURIComponent(providerId)}`,
        );
        const json = (await res.json()) as {
          models?: ProviderModel[];
          defaultModel?: string | null;
          error?: string;
        };
        if (!res.ok) {
          if (!cancelled) toast.error(json.error ?? "Could not load models");
          return;
        }
        if (cancelled) return;
        const list = json.models ?? [];
        setModels(list);
        const row = providers.find((p) => p.id === providerId);
        const next =
          (row?.default_model &&
            list.some((m) => m.id === row.default_model) &&
            row.default_model) ||
          (json.defaultModel &&
            list.some((m) => m.id === json.defaultModel) &&
            json.defaultModel) ||
          list[0]?.id ||
          "";
        setModel(next);
        onModelChange?.(next);
      } finally {
        if (!cancelled) setModelsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [providerId, providers, onModelChange]);

  const filteredModels = React.useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.id.toLowerCase().includes(q) || m.label.toLowerCase().includes(q),
    );
  }, [models, modelQuery]);

  async function onGenerate() {
    if (loading) return; // Prevent double clicks
    
    const hasProviders = providers.length > 0;
    
    if (hasProviders && !providerId) {
      toast.error(
        locale === "ar"
          ? "اربط مزوداً أولاً من إعدادات المزود"
          : "Connect a provider first",
      );
      return;
    }
    if (hasProviders && !model) {
      toast.error(
        locale === "ar" ? "اختر موديلاً" : "Choose a model",
      );
      return;
    }
    
    setInternalLoading(true);
    setInternalResult(null);
    try {
      const settings = getSettings();
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType,
          settings,
          providerId: providerId || undefined,
          model: model || undefined,
        }),
      });
      const json = (await res.json()) as GenerateResponse & { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? "Generation failed");
        return;
      }
      setInternalResult(json);
      onResult?.(json);
      toast.success(locale === "ar" ? "تم التوليد" : "Generated");
    } catch {
      toast.error(locale === "ar" ? "فشل التوليد" : "Generation failed");
    } finally {
      setInternalLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-[0_24px_60px_-40px_rgba(28,25,23,0.35)] sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_end,color-mix(in_oklab,var(--primary)_20%,transparent),transparent_55%)]"
        />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Studio
            </p>
            <h1 className="mt-2 text-[1.75rem] font-bold tracking-tight sm:text-[2.2rem]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {subtitle ??
                (locale === "ar"
                  ? "املأ الإعدادات… ContentForge تبني البرومبت. أنت لا تكتب برومبت يدوياً."
                  : "Fill the form — ContentForge builds the prompt. You never write prompts.")}
            </p>
          </div>
          <Button
            type="button"
            onClick={onGenerate}
            disabled={loading || (providers.length > 0 && (!providerId || !model))}
            className="h-12 rounded-xl px-6 font-semibold shadow-[0_16px_36px_-16px_color-mix(in_oklab,var(--primary)_75%,transparent)]"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                {locale === "ar" ? "جاري التوليد…" : "Generating…"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <Wand2 className="h-4 w-4" />
                {locale === "ar" ? "توليد الآن" : "Generate"}
              </span>
            )}
          </Button>
        </div>
      </section>

      <ToolWorkspaceCtx.Provider value={{ hasProviders: providers.length > 0 }}>
      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <div className="rounded-3xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                {locale === "ar" ? "المزود والموديل" : "Provider & model"}
              </h2>
              <Link
                href="/dashboard/providers"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {t.common.providers}
              </Link>
            </div>

            {providers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-5 text-center">
                <p className="text-sm text-muted-foreground">
                  {locale === "ar"
                    ? "أنت تستخدم التجربة المجانية (5 محاولات). اربط مفتاحك للحصول على ميزات غير محدودة."
                    : "You are on the free trial (5 generations). Connect your API key for unlimited features."}
                </p>
                <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Button asChild className="rounded-xl w-full sm:w-auto" size="sm" variant="outline">
                    <Link href="/dashboard/providers">
                      {locale === "ar" ? "إعدادات المزود" : "Provider Settings"}
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Field label={locale === "ar" ? "المزود" : "Provider"}>
                  <select
                    className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={providerId}
                    onChange={(e) => setProviderId(e.target.value)}
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.provider}
                        {p.is_default
                          ? locale === "ar"
                            ? " · افتراضي"
                            : " · default"
                          : ""}{" "}
                        (••••{p.key_last4})
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label={locale === "ar" ? "الموديل" : "Model"}>
                  {models.length > 12 ? (
                    <Input
                      value={modelQuery}
                      onChange={(e) => setModelQuery(e.target.value)}
                      placeholder={
                        locale === "ar"
                          ? "ابحث في الموديلات…"
                          : "Search models…"
                      }
                      className="mb-2 h-10 rounded-xl"
                    />
                  ) : null}
                  <select
                    className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={model}
                    disabled={modelsLoading || filteredModels.length === 0}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {modelsLoading ? (
                      <option value="">
                        {locale === "ar" ? "جاري تحميل الموديلات…" : "Loading models…"}
                      </option>
                    ) : filteredModels.length === 0 ? (
                      <option value="">
                        {locale === "ar" ? "لا توجد موديلات" : "No models"}
                      </option>
                    ) : (
                      filteredModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                          {m.contextWindow
                            ? ` · ${Math.round(m.contextWindow / 1000)}k`
                            : ""}
                        </option>
                      ))
                    )}
                  </select>
                  <p className="mt-1.5 text-[0.72rem] text-muted-foreground">
                    {modelsLoading
                      ? locale === "ar"
                        ? "نجلب الموديلات من المزود…"
                        : "Fetching models from provider…"
                      : locale === "ar"
                        ? `${filteredModels.length} موديل متاح`
                        : `${filteredModels.length} models available`}
                  </p>
                </Field>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-border bg-card p-4 sm:p-5">
            <h2 className="mb-4 text-sm font-semibold">
              {locale === "ar" ? "إعدادات المحتوى" : "Content settings"}
            </h2>
            <div className="space-y-4">{children}</div>
          </div>

          <Button
            type="button"
            onClick={onGenerate}
            disabled={loading || (providers.length > 0 && (!providerId || !model))}
            className="h-12 w-full rounded-xl font-semibold lg:hidden"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : locale === "ar" ? (
              "توليد الآن"
            ) : (
              "Generate"
            )}
          </Button>
        </div>

        <div id="tool-result-panel" className="rounded-3xl border border-border bg-card p-4 shadow-[0_20px_50px_-36px_rgba(28,25,23,0.3)] sm:p-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-auto">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {locale === "ar" ? "النتيجة" : "Result"}
            </h2>
            {result ? (
              <div className="flex items-center gap-2">
                <FavoriteButton conversationId={result.conversationId} />
                <ShareMenu content={result.content} />
                <CopyButton content={result.content} />
              </div>
            ) : null}
          </div>

          {loading ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm">
                {locale === "ar"
                  ? "نكتب مسودتك الآن…"
                  : "Crafting your draft…"}
              </p>
            </div>
          ) : result ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {result.provider} · {result.model}
              </p>
              <pre className="whitespace-pre-wrap font-sans text-[0.95rem] leading-[1.85] text-foreground">
                {result.content}
              </pre>
            </div>
          ) : (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 text-center">
              <Wand2 className="h-8 w-8 text-primary/70" />
              <p className="mt-3 text-sm text-muted-foreground">
                {locale === "ar"
                  ? "المحتوى المولَّد سيظهر هنا بعد الضغط على توليد."
                  : "Generated content will appear here after you hit Generate."}
              </p>
            </div>
          )}
        </div>
      </div>
      </ToolWorkspaceCtx.Provider>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-[0.8rem] font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function SelectField({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <select
      className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function OutputLanguageField({
  value,
  onChange,
}: {
  value: OutputLanguage;
  onChange: (v: OutputLanguage) => void;
}) {
  const { locale } = useI18n();
  return (
    <Field label={locale === "ar" ? "لغة الإخراج" : "Output language"}>
      <SelectField
        value={value}
        onChange={(v) => onChange(v as OutputLanguage)}
        options={languages.map(([value, label]) => ({ value, label }))}
      />
    </Field>
  );
}

export function TopicField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { locale } = useI18n();
  return (
    <Field label={locale === "ar" ? "الموضوع" : "Topic"}>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          locale === "ar" ? "عن إيه المحتوى؟" : "What should this be about?"
        }
        required
        className="h-11 rounded-xl"
      />
    </Field>
  );
}

export function ChipGroup({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
