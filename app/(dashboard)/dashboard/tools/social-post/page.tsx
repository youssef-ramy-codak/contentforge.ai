"use client";

import * as React from "react";
import {
  ChipGroup,
  Field,
  OutputLanguageField,
  ToolWorkspace,
  type GenerateResponse,
} from "@/components/app/tool-workspace";
import { NicheToTitlesFlow } from "@/components/app/niche-to-titles-flow";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/shared/i18n-provider";
import { ChevronDown, ChevronUp, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OutputLanguage } from "@/lib/constants";

export default function SocialPostToolPage() {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const [topic, setTopic] = React.useState("");
  const [niche, setNiche] = React.useState("");
  const [selectedTitle, setSelectedTitle] = React.useState<string | null>(null);
  const [outputLanguage, setOutputLanguage] =
    React.useState<OutputLanguage>("ar_egyptian");
  const [platform, setPlatform] = React.useState("instagram");
  const [goal, setGoal] = React.useState("engage");
  const [tone, setTone] = React.useState("friendly");
  const [audience, setAudience] = React.useState("");
  const [length, setLength] = React.useState("medium");
  const [ctaEnabled, setCtaEnabled] = React.useState(true);
  const [ctaAction, setCtaAction] = React.useState(
    ar ? "تابع للمزيد" : "Follow for more",
  );
  const [emojiLevel, setEmojiLevel] = React.useState("light");
  const [hashtags, setHashtags] = React.useState("auto");
  const [providerId, setProviderId] = React.useState("");
  const [model, setModel] = React.useState("");
  const [externalResult, setExternalResult] = React.useState<GenerateResponse | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  function handleResult(result: GenerateResponse) {
    setExternalResult(result);
  }

  return (
    <ToolWorkspace
      toolType="social_post"
      title={ar ? "منشور اجتماعي" : "Social Post"}
      subtitle={
        ar
          ? "منشور جاهز للمنصة بالنبرة والطول والـ CTA اللي تختارهم."
          : "Platform-ready posts with tone, length, and CTA under your control."
      }
      getSettings={() => ({
        topic,
        outputLanguage,
        platform,
        goal,
        tone,
        audience,
        length,
        ctaEnabled,
        ctaAction,
        emojiLevel,
        hashtags,
        niche,
        selectedTitle,
      })}
      onProviderChange={setProviderId}
      onModelChange={setModel}
      externalTopic={niche ? { topic, niche, selectedTitle: selectedTitle || "" } : undefined}
      onResult={handleResult}
      externalResult={externalResult}
      externalLoading={isGenerating}
    >
      <NicheToTitlesFlow
        toolType="social_post"
        outputLanguage={outputLanguage}
        providerId={providerId}
        model={model}
        getSettings={() => ({
          topic,
          outputLanguage,
          platform,
          goal,
          tone,
          audience,
          length,
          ctaEnabled,
          ctaAction,
          emojiLevel,
          hashtags,
          niche,
          selectedTitle,
        })}
        onGenerated={handleResult}
        onGeneratingChange={setIsGenerating}
      />

      {/* ── Basic Settings (always visible) ── */}
      {/* 1. Platform — most critical for content format */}
      <Field label={ar ? "المنصة" : "Platform"}>
        <ChipGroup
          value={platform}
          onChange={setPlatform}
          options={[
            { value: "facebook", label: "Facebook" },
            { value: "instagram", label: "Instagram" },
            { value: "linkedin", label: "LinkedIn" },
            { value: "x", label: "X" },
            { value: "threads", label: "Threads" },
          ]}
        />
      </Field>

      {/* 2. Output Language — determines the generated text language */}
      <OutputLanguageField value={outputLanguage} onChange={setOutputLanguage} />

      {/* 3. Goal — shapes the entire tone & CTA */}
      <Field label={ar ? "الهدف" : "Goal"}>
        <ChipGroup
          value={goal}
          onChange={setGoal}
          options={[
            { value: "sell", label: ar ? "بيع" : "Sell" },
            { value: "engage", label: ar ? "تفاعل" : "Engage" },
            { value: "educate", label: ar ? "تعليم" : "Educate" },
            { value: "awareness", label: ar ? "وعي" : "Awareness" },
            { value: "trend", label: ar ? "ترند" : "Trend" },
          ]}
        />
      </Field>

      {/* ── Advanced Settings Toggle ── */}
      <button
        type="button"
        onClick={() => setShowAdvanced((v) => !v)}
        className={cn(
          "group flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all",
          showAdvanced
            ? "border-primary/40 bg-primary/5 text-primary"
            : "border-border bg-muted/30 text-muted-foreground hover:border-primary/30 hover:bg-muted/50 hover:text-foreground",
        )}
      >
        <span className="inline-flex items-center gap-2">
          <Settings2 className="h-4 w-4" />
          {ar ? "إعدادات إضافية" : "Advanced settings"}
        </span>
        {showAdvanced ? (
          <ChevronUp className="h-4 w-4 transition-transform" />
        ) : (
          <ChevronDown className="h-4 w-4 transition-transform" />
        )}
      </button>

      {/* ── Advanced Settings (collapsed by default) ── */}
      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          showAdvanced ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0",
        )}
      >
        <div className="space-y-4 pt-1">
          {/* 4. Tone */}
          <Field label={ar ? "النبرة" : "Tone"}>
            <ChipGroup
              value={tone}
              onChange={setTone}
              options={[
                { value: "professional", label: ar ? "احترافي" : "Professional" },
                { value: "friendly", label: ar ? "ودّي" : "Friendly" },
                { value: "bold", label: ar ? "جريء" : "Bold" },
                { value: "formal", label: ar ? "رسمي" : "Formal" },
                { value: "witty", label: ar ? "ذكي" : "Witty" },
              ]}
            />
          </Field>

          {/* 5. Length */}
          <Field label={ar ? "الطول" : "Length"}>
            <ChipGroup
              value={length}
              onChange={setLength}
              options={[
                { value: "short", label: ar ? "قصير" : "Short" },
                { value: "medium", label: ar ? "متوسط" : "Medium" },
                { value: "long", label: ar ? "طويل" : "Long" },
              ]}
            />
          </Field>

          {/* 6. Audience */}
          <Field label={ar ? "الجمهور" : "Audience"}>
            <Input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="h-11 rounded-xl"
              placeholder={ar ? "مثال: أصحاب المشاريع الصغيرة" : "e.g. founders"}
            />
          </Field>

          {/* 7. CTA */}
          <Field label="CTA">
            <ChipGroup
              value={ctaEnabled ? "yes" : "no"}
              onChange={(v) => setCtaEnabled(v === "yes")}
              options={[
                { value: "yes", label: ar ? "نعم" : "Yes" },
                { value: "no", label: ar ? "لا" : "No" },
              ]}
            />
          </Field>
          {ctaEnabled ? (
            <Field label={ar ? "نص الدعوة" : "CTA text"}>
              <Input
                value={ctaAction}
                onChange={(e) => setCtaAction(e.target.value)}
                className="h-11 rounded-xl"
              />
            </Field>
          ) : null}

          {/* 8. Emoji */}
          <Field label={ar ? "الإيموجي" : "Emoji"}>
            <ChipGroup
              value={emojiLevel}
              onChange={setEmojiLevel}
              options={[
                { value: "none", label: ar ? "بدون" : "None" },
                { value: "light", label: ar ? "خفيف" : "Light" },
                { value: "heavy", label: ar ? "كثير" : "Heavy" },
              ]}
            />
          </Field>

          {/* 9. Hashtags */}
          <Field label={ar ? "الهاشتاج" : "Hashtags"}>
            <ChipGroup
              value={hashtags}
              onChange={setHashtags}
              options={[
                { value: "auto", label: ar ? "تلقائي" : "Auto" },
                { value: "manual", label: ar ? "يدوي" : "Manual" },
                { value: "none", label: ar ? "بدون" : "None" },
              ]}
            />
          </Field>
        </div>
      </div>
    </ToolWorkspace>
  );
}
