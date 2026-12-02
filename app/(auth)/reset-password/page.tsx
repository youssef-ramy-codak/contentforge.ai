"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, KeyRound, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ResetPasswordPage() {
  const { t, locale } = useI18n();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [checking, setChecking] = React.useState(true);
  const [noSession, setNoSession] = React.useState(false);

  // After the callback exchanges the recovery code, a session exists.
  // If the link was opened directly (no recovery session), show guidance.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (!cancelled) {
          setChecking(false);
          if (!data.session) setNoSession(true);
        }
      } catch {
        if (!cancelled) {
          setChecking(false);
          setNoSession(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(
        locale === "ar"
          ? "كلمة المرور يجب أن تكون 8 أحرف على الأقل"
          : "Password must be at least 8 characters"
      );
      return;
    }
    if (password !== confirm) {
      setError(
        locale === "ar" ? "كلمتا المرور غير متطابقتين" : "Passwords do not match"
      );
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setDone(true);
    } catch {
      setError(t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell mode="login">
      <div className="space-y-6 rounded-3xl border border-border/80 bg-card/75 p-5 shadow-[0_24px_60px_-36px_rgba(0,0,0,0.45)] backdrop-blur-md sm:space-y-7 sm:p-7">
        <div className="flex justify-center sm:justify-start">
          <Logo href="/" variant="auth" showWordmark />
        </div>

        {checking ? (
          <p className="text-sm text-muted-foreground">{t.common.loading}</p>
        ) : noSession ? (
          <div className="space-y-3">
            <h1 className="font-display text-[1.5rem] font-semibold leading-[1.2] tracking-tight text-foreground">
              {locale === "ar" ? "الرابط غير صالح" : "Invalid or expired link"}
            </h1>
            <p className="text-[0.92rem] leading-[1.75] text-muted-foreground">
              {locale === "ar"
                ? "يبدو أن رابط إعادة التعيين غير صالح أو منتهي الصلاحية. اطلب رابطاً جديداً من صفحة استعادة كلمة المرور."
                : "This reset link appears to be invalid or expired. Request a new one from the forgot-password page."}
            </p>
            <Link
              href="/forgot-password"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:opacity-90"
            >
              {t.auth.resetPassword}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        ) : done ? (
          <div className="space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/15 text-success">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="font-display text-[1.5rem] font-semibold leading-[1.2] tracking-tight text-foreground">
              {locale === "ar" ? "تم تحديث كلمة المرور" : "Password updated"}
            </h1>
            <p className="text-[0.92rem] leading-[1.75] text-muted-foreground">
              {locale === "ar"
                ? "كلمة مرورك محدّثة وأنت مسجّل الدخول الآن. تابع من لوحة التحكم."
                : "Your password is updated and you're signed in. Continue from your dashboard."}
            </p>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:opacity-90"
            >
              {locale === "ar" ? "الذهاب إلى لوحة التحكم" : "Go to dashboard"}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <KeyRound className="h-6 w-6" />
              </div>
              <h1 className="font-display text-[1.5rem] font-semibold leading-[1.2] tracking-tight text-foreground">
                {locale === "ar" ? "تعيين كلمة مرور جديدة" : "Set a new password"}
              </h1>
              <p className="text-[0.92rem] leading-[1.75] text-muted-foreground">
                {locale === "ar"
                  ? "أدخل كلمة المرور الجديدة مرتين."
                  : "Enter your new password twice."}
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-[0.8rem]">
                  {t.auth.password}
                </Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 rounded-xl border-border/90 bg-card/80 px-4 text-[0.95rem]"
                  placeholder={locale === "ar" ? "8 أحرف على الأقل" : "Min 8 characters"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm" className="text-[0.8rem]">
                  {locale === "ar" ? "تأكيد كلمة المرور" : "Confirm password"}
                </Label>
                <Input
                  id="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="h-12 rounded-xl border-border/90 bg-card/80 px-4 text-[0.95rem]"
                  placeholder={locale === "ar" ? "أعد إدخال كلمة المرور" : "Repeat your password"}
                />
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
                {loading ? t.common.loading : locale === "ar" ? "تحديث كلمة المرور" : "Update password"}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthShell>
  );
}
