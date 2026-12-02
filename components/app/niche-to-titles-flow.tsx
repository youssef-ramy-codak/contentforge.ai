"use client";

import * as React from "react";
import { toast } from "sonner";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/components/shared/i18n-provider";
import { useToolWorkspace } from "@/components/app/tool-workspace";
import { cn } from "@/lib/utils";
import type { ToolType, OutputLanguage } from "@/lib/constants";

type SuggestTitlesResponse = {
  titles: string[];
  provider: string;
  model: string;
  error?: string;
};

type GenerateResponse = {
  conversationId: string;
  content: string;
  provider: string;
  model: string;
  error?: string;
};

type NicheToTitlesFlowProps = {
  toolType: ToolType;
  outputLanguage: OutputLanguage;
  providerId: string;
  model: string;
  getSettings: () => Record<string, unknown>;
  onGenerated: (result: GenerateResponse) => void;
  onGeneratingChange: (isGenerating: boolean) => void;
};

export function NicheToTitlesFlow({
  toolType,
  outputLanguage,
  providerId,
  model,
  getSettings,
  onGenerated,
  onGeneratingChange,
}: NicheToTitlesFlowProps) {
  const { t, locale } = useI18n();
  const { hasProviders } = useToolWorkspace();
  const ar = locale === "ar";

  const [niche, setNiche] = React.useState("");
  const [titles, setTitles] = React.useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = React.useState<string | null>(null);
  const [loadingTitles, setLoadingTitles] = React.useState(false);
  const [generating, setGenerating] = React.useState(false);
  const [showDirectEntry, setShowDirectEntry] = React.useState(false);
  const [directTopic, setDirectTopic] = React.useState("");

  // Refs for smooth scrolling
  const titlesBoxRef = React.useRef<HTMLDivElement>(null);
  const resultAnchorRef = React.useRef<HTMLDivElement>(null);

  function scrollToTitles() {
    setTimeout(() => {
      titlesBoxRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  }

  function scrollToResult() {
    setTimeout(() => {
      // Scroll to the result panel (right column on desktop, below on mobile)
      const resultEl = document.getElementById("tool-result-panel");
      if (resultEl) {
        resultEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
  }

  async function onSuggestTitles() {
    if (loadingTitles) return; // Prevent double clicks
    if (!niche.trim()) {
      toast.error(ar ? "أدخل النيش أولاً" : "Enter a niche first");
      return;
    }
    
    if (hasProviders !== false && (!providerId || !model)) {
      toast.error(ar ? "اختر مزوداً وموديلاً أولاً" : "Select a provider and model first");
      return;
    }

    setLoadingTitles(true);
    setTitles([]);
    setSelectedTitle(null);
    // Scroll to the titles box immediately so user sees loading state
    scrollToTitles();

    try {
      const res = await fetch(`/api/tools/${toolType}/suggest-titles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: niche.trim(),
          outputLanguage,
          providerId: providerId || undefined,
          model: model || undefined,
        }),
      });
      const json = (await res.json()) as SuggestTitlesResponse;
      if (!res.ok) {
        toast.error(json.error ?? (ar ? "فشل جلب العناوين" : "Failed to fetch titles"));
        return;
      }
      setTitles(json.titles);
      // After titles load, scroll again to ensure fully visible
      scrollToTitles();
    } catch {
      toast.error(ar ? "فشل جلب العناوين" : "Failed to fetch titles");
    } finally {
      setLoadingTitles(false);
    }
  }

  async function onTitleClick(title: string) {
    if (generating) return; // Prevent double clicks
    setSelectedTitle(title);
    setGenerating(true);
    onGeneratingChange(true);
    // Scroll to result area when title is clicked
    scrollToResult();

    try {
      const settings = getSettings();
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType,
          settings: {
            ...settings,
            topic: title,
            niche: niche.trim(),
            selectedTitle: title,
          },
          providerId,
          model,
        }),
      });
      const json = (await res.json()) as GenerateResponse;
      if (!res.ok) {
        toast.error(json.error ?? "Generation failed");
        return;
      }
      onGenerated(json);
      toast.success(locale === "ar" ? "تم التوليد" : "Generated");
      // Scroll to result after generation
      scrollToResult();
    } catch {
      toast.error(locale === "ar" ? "فشل التوليد" : "Generation failed");
    } finally {
      setGenerating(false);
      onGeneratingChange(false);
    }
  }

  function onDirectTopicSubmit() {
    if (!directTopic.trim()) {
      toast.error(ar ? "أدخل الموضوع أولاً" : "Enter a topic first");
      return;
    }
    setSelectedTitle(directTopic.trim());
    onGenerated({
      conversationId: "",
      content: "",
      provider: "",
      model: "",
    } as GenerateResponse);
    setDirectTopic("");
    setShowDirectEntry(false);
  }

  function onReset() {
    setNiche("");
    setTitles([]);
    setSelectedTitle(null);
    setShowDirectEntry(false);
  }

  // If we have titles or are loading, show the titles list
  if (titles.length > 0 || loadingTitles) {
    return (
      <div ref={titlesBoxRef} className="scroll-mt-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-sm font-semibold">
            {ar ? "اختر عنواناً" : "Choose a title"}
          </Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-8 text-xs"
          >
            <X className="h-3 w-3 mr-1" />
            {ar ? "بدء من جديد" : "Start over"}
          </Button>
        </div>

        {loadingTitles ? (
          <div className="space-y-2">
            {[...Array(10)].map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-muted/30 animate-pulse"
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {titles.map((title, index) => {
              const isSelected = selectedTitle === title;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onTitleClick(title)}
                  disabled={generating}
                  className={cn(
                    "group w-full flex items-start gap-3 rounded-xl border p-3 text-left transition-all duration-200",
                    isSelected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-sm"
                      : "border-border bg-card hover:border-primary/40 hover:bg-muted/30 hover:shadow-sm",
                    generating && "opacity-50 cursor-not-allowed",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary",
                    )}
                  >
                    {isSelected ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed">{title}</span>
                  {generating && isSelected && (
                    <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-2">
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => setShowDirectEntry(!showDirectEntry)}
            className="h-auto p-0 text-xs text-muted-foreground"
          >
            {showDirectEntry
              ? ar
                ? "إخفاء إدخال الموضوع المباشر"
                : "Hide direct topic entry"
              : ar
                ? "أو أدخل موضوعك مباشرة"
                : "Or enter your own topic directly"}
          </Button>
          {showDirectEntry && (
            <div className="mt-3 flex gap-2">
              <Input
                value={directTopic}
                onChange={(e) => setDirectTopic(e.target.value)}
                placeholder={ar ? "أدخل موضوعك..." : "Enter your topic..."}
                className="h-10 rounded-xl"
                onKeyDown={(e) => {
                  if (e.key === "Enter") onDirectTopicSubmit();
                }}
              />
              <Button
                type="button"
                onClick={onDirectTopicSubmit}
                className="h-10 rounded-xl"
              >
                {ar ? "استخدام" : "Use"}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Initial state: show niche input
  return (
    <div className="space-y-4">
      <Field label={ar ? "النيش" : "Niche"}>
        <Input
          value={niche}
          onChange={(e) => setNiche(e.target.value)}
          placeholder={
            ar
              ? "مثال: التسويق الرقمي، البرمجة، العقارات"
              : "e.g. Marketing, Programming, Real estate"
          }
          className="h-11 rounded-xl"
          onKeyDown={(e) => {
            if (e.key === "Enter") onSuggestTitles();
          }}
        />
      </Field>

      <Button
        type="button"
        onClick={onSuggestTitles}
        disabled={loadingTitles || !niche.trim()}
        className="w-full rounded-xl font-semibold"
      >
        {loadingTitles ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            {ar ? "جاري جلب العناوين…" : "Fetching titles…"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            {ar ? "اقترح عناوين" : "Suggest Titles"}
          </span>
        )}
      </Button>

      <div className="pt-1">
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={() => setShowDirectEntry(!showDirectEntry)}
          className="h-auto p-0 text-xs text-muted-foreground"
        >
          {showDirectEntry
            ? ar
              ? "إخفاء إدخال الموضوع المباشر"
              : "Hide direct topic entry"
            : ar
              ? "أو أدخل موضوعك مباشرة"
              : "Or enter your own topic directly"}
        </Button>
        {showDirectEntry && (
          <div className="mt-3 flex gap-2">
            <Input
              value={directTopic}
              onChange={(e) => setDirectTopic(e.target.value)}
              placeholder={ar ? "أدخل موضوعك..." : "Enter your topic..."}
              className="h-10 rounded-xl"
              onKeyDown={(e) => {
                if (e.key === "Enter") onDirectTopicSubmit();
              }}
            />
            <Button
              type="button"
              onClick={onDirectTopicSubmit}
              className="h-10 rounded-xl"
            >
              {ar ? "استخدام" : "Use"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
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
