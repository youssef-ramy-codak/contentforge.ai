"use client";

import * as React from "react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, RefreshCw, Trash2, Zap, Sparkles } from "lucide-react";
import { InstagramIcon as Instagram, FacebookIcon as Facebook, YoutubeIcon as Youtube, LinkedinIcon as Linkedin } from "@/components/icons/social";
import { cn } from "@/lib/utils";
import { TikTokIcon } from "@/components/icons/tiktok";
import { ThreadsIcon } from "@/components/icons/threads";

type PlatformConnection = {
  id: string;
  platform: string;
  platform_account_name: string | null;
  platform_account_avatar_url: string | null;
  status: string;
  last_error: string | null;
  token_expires_at: string | null;
  created_at: string;
};

const PLATFORM_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  instagram: { label: "Instagram", color: "text-pink-500", icon: Instagram },
  facebook: { label: "Facebook", color: "text-blue-600", icon: Facebook },
  threads: { label: "Threads", color: "text-foreground", icon: ThreadsIcon },
  tiktok: { label: "TikTok", color: "text-black dark:text-white", icon: TikTokIcon },
  youtube: { label: "YouTube", color: "text-red-600", icon: Youtube },
  linkedin: { label: "LinkedIn", color: "text-blue-700", icon: Linkedin },
};

export default function ConnectionsPage() {
  const { t, locale } = useI18n();
  const [connections, setConnections] = React.useState<PlatformConnection[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [connecting, setConnecting] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/publishing/connections");
      if (res.ok) {
        const json = (await res.json()) as { connections: PlatformConnection[] };
        setConnections(json.connections ?? []);
      }
    } catch (err) {
      console.error("[connections] failed to load connections", err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { 
    // eslint-disable-next-line
    load(); 
  }, [load]);

  // Surface OAuth callback results (?success=<platform> or ?error=<msg>) once
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get("success"); // e.g. "youtube" (platform name)
    const error = params.get("error");
    if (success) {
      const label = PLATFORM_CONFIG[success]?.label ?? success;
      toast.success(
        locale === "ar"
          ? `تم ربط ${label} بنجاح`
          : `${label || "Account"} connected successfully`
      );
      // The mount effect already calls load(), so the new connection card
      // appears from that fetch — no need to fetch again here.
    } else if (error) {
      // URLSearchParams already decodes query values; do NOT double-decode.
      toast.error(error);
      // eslint-disable-next-line
      void load();
    }
    if (success || error) {
      // Clean the query string so refresh doesn't re-toast
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [locale, load]);

  async function onConnect(platform: string) {
    setConnecting(platform);
    try {
      const res = await fetch("/api/publishing/connect/" + platform);
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && json.url) {
        window.location.assign(json.url);
      } else {
        toast.error(json.error ?? (locale === "ar" ? "تعذر بدء الربط. تحقق من إعدادات المنصة وحاول مجدداً." : "Could not start account connection. Check the platform setup and try again."));
      }
    } catch (err) {
      console.error(`[connections] failed to start OAuth for ${platform}`, err);
      toast.error(locale === "ar" ? "تعذر الاتصال بالخادم. حاول مجدداً." : "Could not reach the server. Please try again.");
    } finally { setConnecting(null); }
  }

  async function onDisconnect(id: string) {
    if (!confirm(locale === "ar" ? "هل تريد قطع الاتصال؟" : "Disconnect this account?")) return;
    try {
      const res = await fetch("/api/publishing/connections/" + id, { method: "DELETE" });
      if (!res.ok) throw new Error("Disconnect request failed");
      toast.success(locale === "ar" ? "تم قطع الاتصال" : "Disconnected");
      await load();
    } catch {
      toast.error(locale === "ar" ? "تعذر قطع الاتصال. حاول مجدداً." : "Could not disconnect the account. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--primary)_20%,transparent),transparent_60%)]"
        />
        <div className="relative z-10">
          <p className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Content Studio
          </p>
          <h1 className="mt-2 text-[1.75rem] font-bold tracking-tight sm:text-[2.2rem]">
            {locale === "ar" ? "ربط الحسابات" : "Connections"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {locale === "ar"
              ? "اربط حساباتك في المنصات الاجتماعية لتنشر المحتوى مباشرة من مركز البث الذكي."
              : "Connect your social media accounts to publish content directly from Content Studio."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(PLATFORM_CONFIG).map(([platform, config]) => {
          const conns = connections.filter((c) => c.platform === platform);
          const isConnected = conns.length > 0;
          const Icon = config.icon;
          return (
            <div key={platform} className={cn("group relative rounded-3xl border p-5 transition-all duration-300", isConnected ? "border-primary/20 bg-card shadow-sm hover:shadow-md" : "border-dashed border-border/60 bg-muted/20 hover:border-primary/40 hover:bg-muted/40")}>
              <div className="flex items-center gap-3">
                <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl bg-muted shadow-sm transition-transform duration-300 group-hover:scale-110", config.color)}>
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold tracking-tight">{config.label}</p>
                  <p className="text-xs font-medium text-muted-foreground">{isConnected ? (locale === "ar" ? "متصل" : "Connected") : (locale === "ar" ? "غير متصل" : "Not connected")}</p>
                </div>
              </div>

              {conns.map((conn) => (
                <div key={conn.id} className="mt-4 rounded-2xl bg-muted/50 p-3">
                  <p className="text-sm font-medium">{conn.platform_account_name ?? conn.id}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6rem] font-semibold",
                      conn.status === "active" ? "bg-success/15 text-success" : conn.status === "expired" ? "bg-warning/15 text-warning" : "bg-destructive/15 text-destructive"
                    )}>{conn.status}</span>
                    {conn.last_error && <span className="truncate text-[0.6rem] text-destructive">{conn.last_error}</span>}
                  </div>
                  {conn.token_expires_at && (
                    <p className="mt-1 text-[0.6rem] text-muted-foreground">
                      {locale === "ar" ? "انتهاء التوكن: " : "Token expires: "}
                      {new Date(conn.token_expires_at).toLocaleDateString()}
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    {conn.status !== "active" && (
                      <Button variant="outline" size="sm" className="rounded-lg text-xs border-warning/40 text-warning hover:text-warning" onClick={() => onConnect(platform)} disabled={connecting === platform}>
                        <RefreshCw className="mr-1 h-3 w-3" />{locale === "ar" ? "إعادة الربط" : "Reconnect"}
                      </Button>
                    )}
                    <Button variant="destructive" size="sm" className="rounded-lg text-xs" onClick={() => onDisconnect(conn.id)}>
                      <Trash2 className="mr-1 h-3 w-3" />{locale === "ar" ? "قطع" : "Disconnect"}
                    </Button>
                  </div>
                </div>
              ))}

              {!isConnected && (
                <Button variant="outline" className="mt-5 w-full rounded-2xl border-primary/20 bg-background/50 hover:bg-primary hover:text-primary-foreground hover:shadow-lg hover:shadow-primary/20 transition-all duration-300" onClick={() => onConnect(platform)} disabled={connecting === platform}>
                  {connecting === platform ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
                  {locale === "ar" ? "ربط الحساب" : "Connect Account"}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
