import type { OutputLanguage } from "@/lib/constants";

export const OUTPUT_LANGUAGE_LABELS: Record<OutputLanguage, string> = {
  en: "English",
  ar_msa: "Arabic — Modern Standard (Fusha)",
  ar_egyptian: "Arabic — Egyptian",
  ar_saudi: "Arabic — Saudi/Gulf",
  ar_levantine: "Arabic — Levantine",
  ar_moroccan: "Arabic — Moroccan/Maghrebi",
};

export function buildLanguageRules(outputLanguage: OutputLanguage): string {
  const label = OUTPUT_LANGUAGE_LABELS[outputLanguage];

  const dialectNotes: Record<OutputLanguage, string> = {
    en: "Write naturally in contemporary English. Prefer clear, spoken cadence suitable for the chosen platform.",
    ar_msa:
      "اكتب بالعربية الفصحى المعاصرة فقط. التزم بقواعد النحو والإملاء الفصيحة. لا تستخدم لهجات عامية.",
    ar_egyptian:
      "اكتب بالمصري العامي الأصيل (قاهري/إسكندراني حسب السياق). استخدم مفردات وتعابير مصرية طبيعية. ممنوع خلط الفصحى إلا لو اقتباس قصير ضروري.",
    ar_saudi:
      "اكتب بلهجة خليجية/سعودية طبيعية. استخدم تعابير أهل الخليج الشائعة. ممنوع خلط الفصحى أو لهجات أخرى إلا للضرورة.",
    ar_levantine:
      "اكتب بلهجة شامية (لبناني/سوري/فلسطيني حسب السياق العام). كن طبيعياً وواضحاً. ممنوع خلط الفصحى أو اللهجات الأخرى بلا داعٍ.",
    ar_moroccan:
      "اكتب بالدارجة المغاربية بشكل مفهوم لجمهور واسع. تجنب الغموض المفرط. ممنوع خلط الفصحى إلا للضرورة.",
  };

  return [
    "## Language Rules (HARD CONSTRAINT)",
    `Output language / dialect: ${label} (\`${outputLanguage}\`).`,
    dialectNotes[outputLanguage],
    "Write natively in this language/dialect. Do NOT draft in English then translate.",
    "Do NOT mix other languages or dialects unless a brand name or unavoidable loanword requires it.",
    "Match idioms, cultural tone, and grammar of the selected language/dialect.",
    "If the user topic is in another language, still produce the final content in the selected output language.",
  ].join("\n");
}
