"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowUpRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.6h5.1c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.9-4.1 2.9-7 0-.7-.1-1.3-.2-1.9H12z"
      />
      <path
        fill="#34A853"
        d="M6.6 14.3l-.5.4-2.2 1.7C5.5 19.1 8.5 21 12 21c2.4 0 4.4-.8 5.9-2.1l-3.1-2.4c-.8.6-1.9.9-2.8.9-2.2 0-4-1.5-4.7-3.5z"
      />
      <path
        fill="#4A90E2"
        d="M3.9 7.6C3.3 8.8 3 10.1 3 11.5s.3 2.7.9 3.9c0 .1 2.7-2.1 2.7-2.1-.2-.5-.3-1-.3-1.6 0-.6.1-1.1.3-1.6L3.9 7.6z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.2c1.3 0 2.5.5 3.4 1.3l2.6-2.6C16.4 3.4 14.4 2.5 12 2.5 8.5 2.5 5.5 4.4 3.9 7.6l2.7 2.1C7.9 7.7 9.8 6.2 12 6.2z"
      />
    </svg>
  );
}

export function LoginForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("error");
    if (q) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(decodeURIComponent(q));
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) {
        const code = (authError as { code?: string }).code ?? "";
        const m = authError.message.toLowerCase();
        if (
          code === "invalid_credentials" ||
          m.includes("invalid login credentials")
        ) {
          setError(
            locale === "ar"
              ? "لا يوجد حساب بهذا البريد على المشروع الحالي، أو كلمة المرور غير صحيحة. أنشئ حساباً جديداً من «أنشئ حساباً مجانياً» ثم سجّل الدخول."
              : "No account on this project for that email, or the password is wrong. Create an account first, then sign in.",
          );
        } else if (m.includes("email not confirmed")) {
          setError(
            locale === "ar"
              ? "أكد بريدك الإلكتروني أولاً من رسالة التفعيل، أو عطّل Confirm email مؤقتاً من إعدادات Supabase."
              : "Confirm your email first, or disable Confirm email in Supabase Auth settings for local testing.",
          );
        } else {
          setError(authError.message);
        }
        return;
      }
      const { ensureAuthProfile } = await import("@/lib/auth/profile");
      await ensureAuthProfile(supabase);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (
        msg.toLowerCase().includes("failed to fetch") ||
        msg.toLowerCase().includes("networkerror") ||
        msg.toLowerCase().includes("fetch")
      ) {
        setError(
          locale === "ar"
            ? "تعذّر الاتصال بـ Supabase. تأكد أن رابط المشروع في .env.local صحيح وأن المشروع غير محذوف أو متوقف، ثم أعد تشغيل السيرفر."
            : "Could not reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL in .env.local (project may be deleted/paused), then restart the dev server.",
        );
      } else {
        setError(t.common.errorGeneric);
      }
    } finally {
      setLoading(false);
    }
  }

  async function onGoogle() {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { data, error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback`,
          scopes: "openid email profile",
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (authError) {
        setError(
          locale === "ar"
            ? `تعذّر بدء تسجيل Google: ${authError.message}. تأكد أن مزود Google مفعّل في Supabase وأن Client ID/Secret مضبوطان.`
            : `Google sign-in failed: ${authError.message}. Enable Google in Supabase Auth and set Client ID/Secret.`,
        );
        setLoading(false);
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setError(t.common.errorGeneric);
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 rounded-3xl border border-border/80 bg-card/75 p-5 shadow-[0_24px_60px_-36px_rgba(0,0,0,0.45)] backdrop-blur-md sm:space-y-7 sm:p-7">
      <div className="flex justify-center sm:justify-start">
        <Logo href="/" variant="auth" showWordmark />
      </div>
      <div className="space-y-3">
        <p className="hidden text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-primary lg:block">
          {t.auth.loginEyebrow}
        </p>
        <h1 className="font-display text-[1.65rem] font-semibold leading-[1.2] tracking-tight text-foreground sm:text-[1.9rem]">
          {t.auth.loginTitle}
        </h1>
        <p className="text-[0.92rem] leading-[1.75] text-muted-foreground sm:text-[0.95rem]">
          {t.auth.loginSubtitle}
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-12 w-full rounded-xl border-border/90 bg-background/60 text-[0.95rem] font-medium hover:bg-background/90"
        onClick={onGoogle}
        disabled={loading}
      >
        <GoogleIcon className="h-5 w-5" />
        {t.auth.continueWithGoogle}
      </Button>

      <div className="relative text-center text-xs text-muted-foreground">
        <span className="relative z-10 bg-card px-3">{t.auth.orEmail}</span>
        <span className="absolute inset-x-0 top-1/2 h-px bg-border/80" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-[0.8rem]">
            {t.auth.email}
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-xl border-border/90 bg-card/80 px-4 text-[0.95rem]"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password" className="text-[0.8rem]">
              {t.auth.password}
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-muted-foreground transition hover:text-primary"
            >
              {t.auth.forgotPassword}
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded-xl border-border/90 bg-card/80 px-4 pe-11 text-[0.95rem]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {error ? (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {error}
          </motion.p>
        ) : null}

        <Button
          type="submit"
          className="h-12 w-full rounded-xl text-[0.95rem] font-semibold shadow-[0_16px_36px_-14px_color-mix(in_oklab,var(--primary)_75%,transparent)]"
          disabled={loading}
        >
          {loading ? t.common.loading : t.common.logIn}
        </Button>
      </form>

      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-[0.78rem] leading-[1.65] text-muted-foreground">
          {t.auth.secureFooter}
        </p>
      </div>

      <div className="rounded-2xl border border-border/70 bg-background/45 p-4 text-center">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t.auth.signupHook}
        </p>
        <Link
          href="/signup"
          className="mt-2.5 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary transition hover:opacity-90"
        >
          {t.auth.signupHookCta}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
