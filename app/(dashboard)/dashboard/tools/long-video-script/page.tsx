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

export default function LongVideoToolPage() {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const [topic, setTopic] = React.useState("");
  const [niche, setNiche] = React.useState("");
  const [selectedTitle, setSelectedTitle] = React.useState<string | null>(null);
  const [outputLanguage, setOutputLanguage] =
    React.useState<OutputLanguage>("ar_msa");
  const [duration, setDuration] = React.useState("10");
  const [voiceStyle, setVoiceStyle] = React.useState("teacher");
  const [hookStyle, setHookStyle] = React.useState("story");
  const [structureSections, setStructureSections] = React.useState("4");
  const [targetAudience, setTargetAudience] = React.useState("");
  const [endingStyle, setEndingStyle] = React.useState("subscribe");
  const [providerId, setProviderId] = React.useState("");
  const [model, setModel] = React.useState("");
  const [externalResult, setExternalResult] = React.useState<GenerateResponse | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);

  function handleResult(result: GenerateResponse) {
    setExternalResult(result);
  }

  return (
    <ToolWorkspace
      toolType="long_video_script"
      title={ar ? "سكربت فيديو طويل" : "Long Video Script"}
      subtitle={
        ar
          ? "هيكل يوتيوب يحافظ على الانتباه من الهوك للخاتمة."
          : "YouTube structure that holds attention from hook to close."
      }
      getSettings={() => ({
        topic,
        outputLanguage,
        duration,
        voiceStyle,
        hookStyle,
        structureSections: Number(structureSections),
        targetAudience,
        endingStyle,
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
        toolType="long_video_script"
        outputLanguage={outputLanguage}
        providerId={providerId}
        model={model}
        getSettings={() => ({
          topic,
          outputLanguage,
          duration,
          voiceStyle,
          hookStyle,
          structureSections: Number(structureSections),
          targetAudience,
          endingStyle,
          niche,
          selectedTitle,
        })}
        onGenerated={handleResult}
        onGeneratingChange={setIsGenerating}
      />
      <OutputLanguageField value={outputLanguage} onChange={setOutputLanguage} />
      <Field label={ar ? "المدة المستهدفة" : "Duration"}>
        <ChipGroup
          value={duration}
          onChange={setDuration}
          options={[
            { value: "3", label: ar ? "3 دقائق" : "3 min" },
            { value: "5", label: ar ? "5 دقائق" : "5 min" },
            { value: "10", label: ar ? "10 دقائق" : "10 min" },
            { value: "15", label: ar ? "15+ دقيقة" : "15+ min" },
          ]}
        />
      </Field>
      <Field label={ar ? "أسلوب الصوت" : "Voice"}>
        <ChipGroup
          value={voiceStyle}
          onChange={setVoiceStyle}
          options={[
            { value: "teacher", label: ar ? "معلّم" : "Teacher" },
            { value: "friend", label: ar ? "صديق" : "Friend" },
            { value: "professional", label: ar ? "احترافي" : "Pro" },
            { value: "storytelling", label: ar ? "سرد" : "Story" },
            { value: "funny", label: ar ? "فكاهي" : "Funny" },
          ]}
        />
      </Field>
      <Field label={ar ? "الهوك" : "Hook"}>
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
      <Field label={ar ? "عدد الأقسام" : "Sections"}>
        <ChipGroup
          value={structureSections}
          onChange={setStructureSections}
          options={[
            { value: "3", label: "3" },
            { value: "4", label: "4" },
            { value: "5", label: "5" },
            { value: "6", label: "6" },
          ]}
        />
      </Field>
      <Field label={ar ? "الجمهور" : "Audience"}>
        <Input
          value={targetAudience}
          onChange={(e) => setTargetAudience(e.target.value)}
          className="h-11 rounded-xl"
          placeholder={ar ? "مثال: مطورين مبتدئين" : "e.g. beginner developers"}
        />
      </Field>
      <Field label={ar ? "الخاتمة" : "Ending"}>
        <ChipGroup
          value={endingStyle}
          onChange={setEndingStyle}
          options={[
            { value: "subscribe", label: ar ? "اشترك" : "Subscribe" },
            { value: "comment", label: ar ? "علّق" : "Comment" },
            { value: "question", label: ar ? "سؤال" : "Question" },
            { value: "summary", label: ar ? "تلخيص" : "Summary" },
          ]}
        />
      </Field>
    </ToolWorkspace>
  );
}
