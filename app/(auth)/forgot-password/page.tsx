"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, KeyRound, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  const { t, locale } = useI18n();
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      setSent(true);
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

        {sent ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MailCheck className="h-6 w-6" />
            </div>
            <h1 className="font-display text-[1.5rem] font-semibold leading-[1.2] tracking-tight text-foreground">
              {locale === "ar" ? "تحقق من بريدك" : "Check your email"}
            </h1>
            <p className="text-[0.92rem] leading-[1.75] text-muted-foreground">
              {locale === "ar"
                ? `أرسلنا رابط إعادة تعيين كلمة المرور إلى ${email}. افتحه خلال ساعة لإكمال العملية.`
                : `We sent a password reset link to ${email}. Open it within the hour to finish.`}
            </p>
            <Link
              href="/login"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:opacity-90"
            >
              {t.common.logIn}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </motion.div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <KeyRound className="h-6 w-6" />
              </div>
              <h1 className="font-display text-[1.5rem] font-semibold leading-[1.2] tracking-tight text-foreground">
                {locale === "ar" ? "إعادة تعيين كلمة المرور" : "Reset your password"}
              </h1>
              <p className="text-[0.92rem] leading-[1.75] text-muted-foreground">
                {locale === "ar"
                  ? "أدخل بريدك وسنرسل لك رابطاً لإعادة تعيين كلمة المرور."
                  : "Enter your email and we'll send you a link to reset your password."}
              </p>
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 rounded-xl border-border/90 bg-card/80 px-4 text-[0.95rem]"
                  placeholder="you@studio.com"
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
                {loading
                  ? t.common.loading
                  : locale === "ar"
                    ? "إرسال الرابط"
                    : "Send reset link"}
              </Button>
            </form>

            <div className="rounded-2xl border border-border/70 bg-background/45 p-4 text-center">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {locale === "ar" ? "تذكّرت كلمة المرور؟" : "Remembered your password?"}
              </p>
              <Link
                href="/login"
                className="mt-2.5 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary transition hover:opacity-90"
              >
                {t.common.logIn}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
}
