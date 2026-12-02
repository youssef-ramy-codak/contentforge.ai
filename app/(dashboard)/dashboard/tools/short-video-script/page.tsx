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
import type { OutputLanguage } from "@/lib/constants";

export default function ShortVideoToolPage() {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const [topic, setTopic] = React.useState("");
  const [niche, setNiche] = React.useState("");
  const [selectedTitle, setSelectedTitle] = React.useState<string | null>(null);
  const [outputLanguage, setOutputLanguage] =
    React.useState<OutputLanguage>("ar_egyptian");
  const [platform, setPlatform] = React.useState("tiktok");
  const [duration, setDuration] = React.useState("30");
  const [hookStyle, setHookStyle] = React.useState("question");
  const [voiceEnergy, setVoiceEnergy] = React.useState("high_energy");
  const [endingStyle, setEndingStyle] = React.useState("cta");
  const [targetAudience, setTargetAudience] = React.useState("");
  const [providerId, setProviderId] = React.useState("");
  const [model, setModel] = React.useState("");
  const [externalResult, setExternalResult] = React.useState<GenerateResponse | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);

  function handleResult(result: GenerateResponse) {
    setExternalResult(result);
  }

  return (
    <ToolWorkspace
      toolType="short_video_script"
      title={ar ? "سكربت فيديو قصير" : "Short Video Script"}
      subtitle={
        ar
          ? "هوك قوي، إيقاع موقّت، ونهاية تخلي المشاهد يكمل."
          : "Retention-first scripts with timed hooks and endings that earn the next watch."
      }
      getSettings={() => ({
        topic,
        outputLanguage,
        platform,
        duration,
        hookStyle,
        voiceEnergy,
        endingStyle,
        targetAudience,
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
        toolType="short_video_script"
        outputLanguage={outputLanguage}
        providerId={providerId}
        model={model}
        getSettings={() => ({
          topic,
          outputLanguage,
          platform,
          duration,
          hookStyle,
          voiceEnergy,
          endingStyle,
          targetAudience,
          niche,
          selectedTitle,
        })}
        onGenerated={handleResult}
        onGeneratingChange={setIsGenerating}
      />
      <OutputLanguageField value={outputLanguage} onChange={setOutputLanguage} />
      <Field label={ar ? "المنصة" : "Platform"}>
        <ChipGroup
          value={platform}
          onChange={setPlatform}
          options={[
            { value: "tiktok", label: "TikTok" },
            { value: "instagram_reels", label: "Reels" },
            { value: "youtube_shorts", label: "Shorts" },
          ]}
        />
      </Field>
      <Field label={ar ? "المدة" : "Duration"}>
        <ChipGroup
          value={duration}
          onChange={setDuration}
          options={[
            { value: "15", label: "15s" },
            { value: "30", label: "30s" },
            { value: "60", label: "60s" },
            { value: "90", label: "90s" },
          ]}
        />
      </Field>
      <Field label={ar ? "أسلوب الهوك" : "Hook"}>
        <ChipGroup
          value={hookStyle}
          onChange={setHookStyle}
          options={[
            { value: "shock", label: ar ? "صدمة" : "Shock" },
            { value: "question", label: ar ? "سؤال" : "Question" },
            { value: "story", label: ar ? "قصة" : "Story" },
            { value: "fact", label: ar ? "حقيقة" : "Fact" },
            { value: "problem", label: ar ? "مشكلة" : "Problem" },
            { value: "challenge", label: ar ? "تحدي" : "Challenge" },
          ]}
        />
      </Field>
      <Field label={ar ? "الطاقة" : "Energy"}>
        <ChipGroup
          value={voiceEnergy}
          onChange={setVoiceEnergy}
          options={[
            { value: "high_energy", label: ar ? "عالية" : "High" },
            { value: "calm", label: ar ? "هادئة" : "Calm" },
            { value: "funny", label: ar ? "فكاهية" : "Funny" },
            { value: "storytelling", label: ar ? "سرد" : "Story" },
          ]}
        />
      </Field>
      <Field label={ar ? "النهاية" : "Ending"}>
        <ChipGroup
          value={endingStyle}
          onChange={setEndingStyle}
          options={[
            { value: "cta", label: "CTA" },
            { value: "question", label: ar ? "سؤال" : "Question" },
            { value: "cliffhanger", label: ar ? "تشويق" : "Cliffhanger" },
            { value: "summary", label: ar ? "تلخيص" : "Summary" },
          ]}
        />
      </Field>
      <Field label={ar ? "الجمهور المستهدف" : "Audience"}>
        <Input
          value={targetAudience}
          onChange={(e) => setTargetAudience(e.target.value)}
          className="h-11 rounded-xl"
          placeholder={ar ? "مثال: شباب مهتمين بالبيزنس" : "e.g. creators 18-30"}
        />
      </Field>
    </ToolWorkspace>
  );
}
