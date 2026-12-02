"use client";

import * as React from "react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function PublishingSettingsPage() {
  const { t, locale } = useI18n();
  const [defaultHashtags, setDefaultHashtags] = React.useState("");

  function onSave(e: React.FormEvent) {
    e.preventDefault();
    toast.success(locale === "ar" ? "تم الحفظ" : "Saved");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-primary">Publishing</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {locale === "ar" ? "إعدادات النشر" : "Publishing Settings"}
        </h1>
      </div>

      <form onSubmit={onSave} className="space-y-6 rounded-3xl border border-border bg-card p-6">
        <div className="space-y-2">
          <Label>{locale === "ar" ? "الهاشتاجات الافتراضية" : "Default Hashtags"}</Label>
          <Input
            value={defaultHashtags}
            onChange={(e) => setDefaultHashtags(e.target.value)}
            placeholder="#contentforge #socialmedia"
            className="h-11 rounded-xl"
          />
          <p className="text-xs text-muted-foreground">
            {locale === "ar"
              ? "ستُضاف هذه الهاشتاجات تلقائياً إلى جميع المنشورات"
              : "These hashtags will be added to all posts automatically"}
          </p>
        </div>

        <Button type="submit" className="rounded-xl">
          {t.common.save}
        </Button>
      </form>

      <div className="rounded-3xl border border-border bg-card p-6">
        <h2 className="font-semibold">{locale === "ar" ? "حول النشر" : "About Publishing"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {locale === "ar"
            ? "منصة النشر من ContentForge تسمح لك بنشر المحتوى إلى منصات متعددة في وقت واحد. اربط حساباتك، أنشئ منشورك، وانشر أو جدول النشر."
            : "ContentForge Publishing lets you publish content to multiple platforms at once. Connect your accounts, compose your post, and publish or schedule."}
        </p>
      </div>
    </div>
  );
}
