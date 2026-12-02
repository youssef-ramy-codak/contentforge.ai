"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type SafeProvider = {
  id: string;
  provider: string;
  key_last4: string;
  is_default: boolean;
  default_model: string | null;
  status: string;
};

const PROVIDER_OPTIONS = [
  { id: "openai", label: "OpenAI" },
  { id: "google-gemini", label: "Google Gemini" },
  { id: "anthropic", label: "Anthropic Claude" },
  { id: "grok", label: "xAI Grok" },
  { id: "groq", label: "Groq" },
  { id: "openrouter", label: "OpenRouter" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "mistral", label: "Mistral" },
  { id: "together", label: "Together AI" },
] as const;

export default function ProvidersPage() {
  const { t, locale } = useI18n();
  const [providers, setProviders] = React.useState<SafeProvider[]>([]);
  const [provider, setProvider] = React.useState<string>("openrouter");
  const [apiKey, setApiKey] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [loadingList, setLoadingList] = React.useState(true);
  const [testingId, setTestingId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/providers");
      const json = (await res.json()) as { providers?: SafeProvider[]; error?: string };
      if (!res.ok) {
        toast.error(json.error ?? t.common.errorGeneric);
        return;
      }
      setProviders(json.providers ?? []);
    } finally {
      setLoadingList(false);
    }
  }, [t.common.errorGeneric]);

  React.useEffect(() => {
    // eslint-disable-next-line
    void load();
  }, [load]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    const key = apiKey.trim();
    if (key.length < 8) {
      toast.error(
        locale === "ar" ? "مفتاح API قصير جداً" : "API key is too short",
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: key,
          isDefault: providers.length === 0,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? t.common.errorGeneric);
        return;
      }
      toast.success(
        locale === "ar" ? "تم ربط المزود بنجاح" : "Provider connected",
      );
      setApiKey("");
      await load();
    } finally {
      setLoading(false);
    }
  }

  async function onTest(row: SafeProvider) {
    setTestingId(row.id);
    try {
      const res = await fetch("/api/providers/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: row.provider,
          providerRowId: row.id,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        sample?: string;
        message?: string;
        error?: string;
      };
      if (json.ok) {
        toast.success(
          locale === "ar"
            ? `الاتصال ناجح · ${json.sample ?? "OK"}`
            : `Connected · ${json.sample ?? "OK"}`,
        );
        await load();
      } else {
        toast.error(json.message ?? json.error ?? "Connection failed");
      }
    } finally {
      setTestingId(null);
    }
  }

  async function onDelete(id: string) {
    const res = await fetch(`/api/providers/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(t.common.errorGeneric);
      return;
    }
    toast.success(locale === "ar" ? "تم الحذف" : "Deleted");
    await load();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">
          BYOK
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {t.common.providers}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {locale === "ar"
            ? "أحضِر مفتاحك من المزود. نُشفّره عند التخزين ولا نعرضه مرة أخرى. الاستهلاك يُحسب على حسابك لدى المزود مباشرة."
            : "Bring your own key. We encrypt it at rest and never show it again. Usage bills go to your provider account."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: locale === "ar" ? "تشفير قوي" : "Encrypted",
            body: locale === "ar" ? "AES-GCM على السيرفر" : "AES-GCM at rest",
          },
          {
            icon: PlugZap,
            title: locale === "ar" ? "تحقق فوري" : "Live validate",
            body: locale === "ar" ? "نختبر المفتاح قبل الحفظ" : "We verify before save",
          },
          {
            icon: KeyRound,
            title: locale === "ar" ? "بلا توكنات" : "No token sales",
            body: locale === "ar" ? "تدفع للمزود مباشرة" : "You pay the provider",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <Icon className="h-4 w-4 text-primary" />
              <p className="mt-3 text-sm font-semibold">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={onSave}
        className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-[0_20px_50px_-36px_rgba(28,25,23,0.4)] sm:p-6"
      >
        <div className="space-y-2">
          <Label htmlFor="provider">
            {locale === "ar" ? "المزود" : "Provider"}
          </Label>
          <select
            id="provider"
            className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
          >
            {PROVIDER_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="apiKey">API Key</Label>
          <Input
            id="apiKey"
            type="password"
            autoComplete="off"
            required
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-... / or-... / AIza..."
            className="h-11 rounded-xl"
          />
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-xl font-semibold sm:w-auto sm:min-w-[10rem]"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.common.loading}
            </span>
          ) : locale === "ar" ? (
            "ربط المزود"
          ) : (
            "Connect provider"
          )}
        </Button>
      </form>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {locale === "ar" ? "المزودون المرتبطون" : "Connected providers"}
        </h2>
        {loadingList ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
            {t.common.loading}
          </div>
        ) : providers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
            <KeyRound className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              {locale === "ar"
                ? "لا يوجد مزود مرتبط بعد. أضف مفتاحاً للبدء."
                : "No providers connected yet. Add a key to start."}
            </p>
          </div>
        ) : (
          providers.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold capitalize">{row.provider}</p>
                  {row.is_default ? (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[0.65rem] font-semibold text-primary">
                      {locale === "ar" ? "افتراضي" : "Default"}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold",
                      row.status === "valid"
                        ? "bg-success/15 text-success"
                        : row.status === "invalid"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {row.status === "valid" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : null}
                    {row.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  ••••{row.key_last4}
                  {row.default_model ? ` · ${row.default_model}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  disabled={testingId === row.id}
                  onClick={() => onTest(row)}
                >
                  {testingId === row.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : locale === "ar" ? (
                    "اختبار"
                  ) : (
                    "Test"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => onDelete(row.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
