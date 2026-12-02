"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, ValidationError } from "@formspree/react";
import { Check, Loader2, MessageCircle, Mail, Phone, Send } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";

const SUPPORT_EMAIL = "youssefcodak@gmail.com";
const CONTACT_PHONE = "01132737813";
const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "201132737813";
const FORMSPREE_ID = process.env.NEXT_PUBLIC_FORMSPREE_FORM_ID ?? "xpqvrgqb";

// ─── Contact Form ────────────────────────────────────────────────────────────

function ContactForm({ ar }: { ar: boolean }) {
  const [state, handleSubmit] = useForm(FORMSPREE_ID);

  // Client-side email validation before Formspree submit
  const [email, setEmail] = React.useState("");
  const [emailError, setEmailError] = React.useState("");
  const [name, setName] = React.useState("");
  const [nameError, setNameError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [messageError, setMessageError] = React.useState("");

  function validateAndSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    let valid = true;

    if (!name.trim()) {
      setNameError(ar ? "الاسم مطلوب" : "Name is required");
      valid = false;
    } else {
      setNameError("");
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      setEmailError(ar ? "البريد الإلكتروني مطلوب" : "Email is required");
      valid = false;
    } else if (!emailRegex.test(email)) {
      setEmailError(ar ? "صيغة البريد الإلكتروني غير صحيحة" : "Please enter a valid email address");
      valid = false;
    } else {
      setEmailError("");
    }

    if (!message.trim()) {
      setMessageError(ar ? "الرسالة مطلوبة" : "Message is required");
      valid = false;
    } else {
      setMessageError("");
    }

    if (valid) {
      // Let Formspree handle the actual submit
      handleSubmit(e);
    }
  }

  if (state.succeeded) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-6 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/30">
          <Check className="h-7 w-7 text-emerald-500" />
        </span>
        <h3 className="text-lg font-semibold text-foreground">
          {ar ? "تم الإرسال!" : "Message sent!"}
        </h3>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          {ar
            ? "شكراً لتواصلك. هنرد عليك في أقرب وقت ممكن."
            : "Thanks for reaching out. We'll get back to you as soon as possible."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={validateAndSubmit} noValidate className="space-y-5">
      {/* Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-sm font-medium">
          {ar ? "الاسم" : "Name"} <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => { setName(e.target.value); if (nameError) setNameError(""); }}
          placeholder={ar ? "اسمك الكامل" : "Your full name"}
          className={cn(
            "h-11 rounded-xl transition-colors",
            nameError && "border-destructive focus-visible:ring-destructive/40"
          )}
          aria-describedby={nameError ? "name-error" : undefined}
        />
        {nameError && (
          <p id="name-error" className="text-xs text-destructive">{nameError}</p>
        )}
        <ValidationError field="name" prefix={ar ? "الاسم" : "Name"} errors={state.errors} className="text-xs text-destructive" />
      </div>

      {/* Email */}
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-medium">
          {ar ? "البريد الإلكتروني" : "Email"} <span className="text-destructive">*</span>
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(""); }}
          placeholder={ar ? "بريدك الإلكتروني" : "you@example.com"}
          className={cn(
            "h-11 rounded-xl transition-colors",
            emailError && "border-destructive focus-visible:ring-destructive/40"
          )}
          aria-describedby={emailError ? "email-error" : undefined}
        />
        {emailError && (
          <p id="email-error" className="text-xs text-destructive">{emailError}</p>
        )}
        <ValidationError field="email" prefix={ar ? "البريد الإلكتروني" : "Email"} errors={state.errors} className="text-xs text-destructive" />
      </div>

      {/* Message */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="message" className="text-sm font-medium">
            {ar ? "الرسالة" : "Message"} <span className="text-destructive">*</span>
          </Label>
          <span className="text-[0.7rem] text-muted-foreground tabular-nums">
            {message.length} / 2000
          </span>
        </div>
        <Textarea
          id="message"
          name="message"
          rows={6}
          maxLength={2000}
          value={message}
          onChange={(e) => { setMessage(e.target.value); if (messageError) setMessageError(""); }}
          placeholder={ar ? "كيف يمكننا مساعدتك؟" : "How can we help you?"}
          className={cn(
            "min-h-[140px] rounded-xl resize-none transition-colors",
            messageError && "border-destructive focus-visible:ring-destructive/40"
          )}
          aria-describedby={messageError ? "message-error" : undefined}
        />
        {messageError && (
          <p id="message-error" className="text-xs text-destructive">{messageError}</p>
        )}
        <ValidationError field="message" prefix={ar ? "الرسالة" : "Message"} errors={state.errors} className="text-xs text-destructive" />
      </div>

      {/* Honeypot (spam protection) */}
      <input type="text" name="_gotcha" className="hidden" aria-hidden tabIndex={-1} />

      {/* Formspree server-level error */}
      {state.errors && state.errors.getFormErrors().length > 0 && (
        <p className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {ar
            ? "حدث خطأ أثناء الإرسال. حاول مرة أخرى."
            : "Something went wrong sending your message. Please try again."}
        </p>
      )}

      <Button
        type="submit"
        disabled={state.submitting}
        className="h-11 w-full rounded-xl font-semibold"
      >
        {state.submitting ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            {ar ? "جارٍ الإرسال…" : "Sending…"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <Send className="h-4 w-4" />
            {ar ? "إرسال الرسالة" : "Send message"}
          </span>
        )}
      </Button>
    </form>
  );
}

// ─── WhatsApp Button ─────────────────────────────────────────────────────────

function WhatsAppButton({ ar }: { ar: boolean }) {
  const defaultMsg = ar
    ? "أهلاً، عندي سؤال عن ContentForge"
    : "Hi, I have a question about ContentForge";

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(defaultMsg)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3.5 rounded-2xl border border-[#25D366]/30 bg-[#25D366]/8 px-5 py-4 transition-all hover:border-[#25D366]/60 hover:bg-[#25D366]/15 hover:shadow-[0_8px_24px_-12px_rgba(37,211,102,0.35)] active:scale-[0.98]"
      style={{ textDecoration: "none" }}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white shadow-md shadow-[#25D366]/30 transition-transform group-hover:scale-105">
        <MessageCircle className="h-5 w-5" />
      </span>
      <span className="flex flex-col">
        <span className="font-semibold text-foreground">
          {ar ? "تواصل عبر واتساب" : "Chat on WhatsApp"}
        </span>
        <span className="text-xs text-muted-foreground">
          {ar ? "رد سريع عادةً" : "Usually replies fast"}
        </span>
      </span>
    </a>
  );
}

function CallButton({ ar }: { ar: boolean }) {
  return (
    <a
      href={`tel:${CONTACT_PHONE}`}
      className="group flex items-center gap-3.5 rounded-2xl border border-primary/30 bg-primary/5 px-5 py-4 transition-all hover:border-primary/60 hover:bg-primary/10 active:scale-[0.98]"
      style={{ textDecoration: "none" }}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/20 transition-transform group-hover:scale-105">
        <Phone className="h-5 w-5" />
      </span>
      <span className="flex flex-col">
        <span className="font-semibold text-foreground">
          {ar ? "اتصل بنا الآن" : "Call us now"}
        </span>
        <span className="text-xs text-muted-foreground" dir="ltr">
          {CONTACT_PHONE}
        </span>
      </span>
    </a>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ContactPage() {
  const { locale } = useI18n();
  const ar = locale === "ar";

  const legalLinks = [
    { href: "/terms", label: ar ? "الشروط" : "Terms" },
    { href: "/privacy", label: ar ? "الخصوصية" : "Privacy" },
    { href: "/refund-policy", label: ar ? "سياسة الاسترداد" : "Refund policy" },
    { href: "/contact", label: ar ? "تواصل معنا" : "Contact" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Page body */}
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          {/* Header */}
          <div className="mb-10 lg:mb-14">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-primary">
              {ar ? "تواصل معنا" : "Get in touch"}
            </p>
            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem]">
              {ar ? "نحن هنا للمساعدة" : "We're here to help"}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              {ar
                ? "اكتب رسالتك وهنرد عليك في غضون يوم عمل واحد."
                : "Send us a message and we'll reply within one business day."}
            </p>
          </div>

          {/* Two-column layout */}
          <div className="grid gap-10 lg:grid-cols-[1fr_300px] lg:items-start lg:gap-14">
            {/* Left: Form */}
            <div className="rounded-2xl border border-border/70 bg-card/50 p-6 shadow-sm sm:p-8">
              <h2 className="mb-6 text-[0.95rem] font-semibold text-foreground">
                {ar ? "أرسل رسالة" : "Send a message"}
              </h2>
              <ContactForm ar={ar} />
            </div>

            {/* Right: Quick-contact sidebar */}
            <div className="space-y-4">
              {/* WhatsApp — prominently at top */}
              <div className="rounded-2xl border border-border/70 bg-card/50 p-5 shadow-sm">
                <p className="mb-3 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {ar ? "تواصل مباشر" : "Direct contact"}
                </p>
                <div className="mb-3">
                  <CallButton ar={ar} />
                </div>
                <WhatsAppButton ar={ar} />
              </div>

              {/* Email fallback */}
              <div className="rounded-2xl border border-border/70 bg-card/50 p-5 shadow-sm">
                <p className="mb-3 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {ar ? "البريد الإلكتروني" : "Email"}
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Mail className="h-4 w-4" />
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                      {SUPPORT_EMAIL}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {ar ? "دعم تقني" : "Support"}
                    </span>
                  </span>
                </a>
              </div>

              {/* Response time note */}
              <div className="rounded-xl border border-border/50 bg-muted/30 px-4 py-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {ar
                    ? "⏱ بنرد عادةً خلال يوم عمل واحد. للأمور العاجلة، واتساب أسرع."
                    : "⏱ We typically reply within one business day. For urgent matters, WhatsApp is faster."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-6">
          <Logo href="/" variant="footer" />
          <nav
            aria-label={ar ? "روابط قانونية" : "Legal links"}
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground"
          >
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="text-center text-xs text-muted-foreground">
            ContentForge — forge content that ships.
          </p>
        </div>
      </footer>
    </div>
  );
}
