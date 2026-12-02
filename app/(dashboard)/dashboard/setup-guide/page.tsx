"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import { AiProviderId } from "@/lib/constants";

// Type for the provider config
type ProviderGuide = {
  id: AiProviderId;
  name: string;
  badge: "free" | "paid";
  intro: string;
  url: string;
  freeModel: string | null;
  steps: string[];
};

const providers: ProviderGuide[] = [
  {
    id: "google-gemini",
    name: "Google Gemini",
    badge: "free",
    intro: "نموذج قوي وسريع من جوجل، يتميز بوجود خطة مجانية ممتازة.",
    url: "https://aistudio.google.com/app/apikey",
    freeModel: "gemini-1.5-flash أو gemini-2.5-flash",
    steps: [
      "دوس على اللينك اللي فوق.",
      "سجل دخول بحساب جوجل بتاعك.",
      "دوس على 'Create API Key' (إنشاء مفتاح).",
      "لو سألك على مشروع، اختار إنشاء مشروع جديد (Create a new project).",
      "انسخ المفتاح (هيبدأ بـ AIza) والصقه في الخانة تحت.",
    ],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    badge: "free",
    intro: "منصة بتجمع كل الموديلات في مكان واحد، وفيها موديلات مجانية بالكامل.",
    url: "https://openrouter.ai/keys",
    freeModel: "أي موديل اسمه بينتهي بكلمة :free",
    steps: [
      "تنبيه هام: OpenRouter مش موديل واحد، ده بوابة بتدخلك على موديلات كتير. الموديلات المجانية بيكون مكتوب جنبها :free.",
      "دوس على اللينك اللي فوق وسجل دخول.",
      "دوس على زرار 'Create Key'.",
      "اكتب اسم للمفتاح (اختياري) ودوس Create.",
      "انسخ المفتاح (هيبدأ بـ sk-or) والصقه تحت قبل ما تقفل الصفحة.",
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    badge: "free",
    intro: "منافس قوي جداً بيقدم رصيد تجريبي مجاني ضخم (5 مليون توكن لمدة شهر) بمجرد التسجيل.",
    url: "https://platform.deepseek.com/api_keys",
    freeModel: "deepseek-chat",
    steps: [
      "دوس على اللينك اللي فوق وسجل حساب جديد.",
      "روح على قسم 'API Keys' من القائمة.",
      "دوس على 'Create new API key'.",
      "انسخ المفتاح اللي هيظهر والصقه تحت.",
    ],
  },
  {
    id: "groq",
    name: "Groq",
    badge: "free",
    intro: "أسرع منصة ذكاء اصطناعي حالياً، والخدمة مجانية تماماً في فترة البيتا الحالية.",
    url: "https://console.groq.com/keys",
    freeModel: "llama3-8b-8192 (أو أي موديل Llama)",
    steps: [
      "دوس على اللينك اللي فوق وسجل دخول.",
      "دوس على زرار 'Create API Key'.",
      "اكتب اسم للمفتاح ودوس Create.",
      "انسخ المفتاح (هيبدأ بـ gsk_) والصقه تحت.",
    ],
  },
  {
    id: "mistral",
    name: "Mistral AI",
    badge: "free",
    intro: "شركة أوروبية رائدة، بتقدم خطة مجانية (Experiment Mode) للتجربة.",
    url: "https://console.mistral.ai/api-keys/",
    freeModel: "open-mistral-7b",
    steps: [
      "دوس على اللينك اللي فوق وسجل حساب.",
      "روح على صفحة الـ API Keys في المنصة (La Plateforme).",
      "دوس على 'Create new key'.",
      "انسخ المفتاح والصقه تحت.",
    ],
  },
  {
    id: "together",
    name: "Together AI",
    badge: "free",
    intro: "منصة ممتازة للموديلات المفتوحة، بتديك رصيد مجاني 5$ بمجرد التسجيل.",
    url: "https://api.together.xyz/settings/api-keys",
    freeModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
    steps: [
      "دوس على اللينك اللي فوق وسجل حساب.",
      "هتلاقي مفتاح جاهز باسم 'Default Key' أو ممكن تدوس 'Create Key'.",
      "انسخ المفتاح والصقه تحت.",
    ],
  },
  {
    id: "openai",
    name: "OpenAI (ChatGPT)",
    badge: "paid",
    intro: "الشركة المطورة لـ ChatGPT. لا يوجد رصيد مجاني للمشتركين الجدد.",
    url: "https://platform.openai.com/api-keys",
    freeModel: null,
    steps: [
      "دوس على اللينك اللي فوق وسجل دخول.",
      "لازم الأول تروح على قسم Billing وتضيف بطاقة دفع وتشحن رصيد (أقل حاجة 5$).",
      "بعد ما تشحن، ارجع لصفحة API Keys ودوس 'Create new secret key'.",
      "انسخ المفتاح (هيبدأ بـ sk-) والصقه تحت.",
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    badge: "paid",
    intro: "الشركة المطورة لموديلات Claude القوية. يتطلب الدفع المسبق.",
    url: "https://console.anthropic.com/settings/keys",
    freeModel: null,
    steps: [
      "دوس على اللينك اللي فوق وسجل دخول.",
      "روح على قسم Billing وضيف بطاقة دفع واشحن رصيدك.",
      "بعدها ارجع لقسم API Keys ودوس 'Create Key'.",
      "انسخ المفتاح (هيبدأ بـ sk-ant) والصقه تحت.",
    ],
  },
  {
    id: "grok",
    name: "xAI (Grok)",
    badge: "paid",
    intro: "الشركة المطورة لـ Grok. الدفع حسب الاستخدام ويتطلب بطاقة.",
    url: "https://console.x.ai/api-keys",
    freeModel: null,
    steps: [
      "دوس على اللينك اللي فوق وسجل حساب.",
      "اربط بطاقة دفع في قسم Billing.",
      "دوس على 'Create API Key'.",
      "انسخ المفتاح والصقه تحت.",
    ],
  },
];

function ProviderCard({ provider }: { provider: ProviderGuide }) {
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const handleSave = async () => {
    if (!key.trim()) return;
    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider.id,
          apiKey: key.trim(),
          isDefault: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "حصل مشكلة في التحقق من المفتاح");
      }

      setStatus("success");
      setMessage("تم حفظ وتأكيد المفتاح بنجاح! المفتاح مشفر وآمن.");
      setKey("");
    } catch (err: unknown) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "المفتاح غير صحيح أو اترفض من المزود.");
    }
  };

  return (
    <details 
      className="group bg-card text-card-foreground border rounded-lg shadow-sm overflow-hidden mb-4 transition-all"
      open={isOpen}
      onToggle={(e) => setIsOpen(e.currentTarget.open)}
    >
      <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors font-medium select-none list-none [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-3">
          <KeyRound className="w-5 h-5 text-muted-foreground" />
          <span className="text-lg">{provider.name}</span>
          {provider.badge === "free" ? (
            <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">
              🟢 مجاني بدون بطاقة دفع
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800">
              🟡 محتاج بطاقة دفع
            </span>
          )}
        </div>
        <svg
          className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </summary>

      <div className="p-4 pt-2 border-t bg-muted/20">
        <p className="text-sm text-muted-foreground mb-4">{provider.intro}</p>
        
        {provider.freeModel && (
          <div className="mb-4 p-3 bg-primary/5 rounded-md border border-primary/20">
            <p className="text-sm font-medium text-foreground">💡 الموديل المجاني المقترح:</p>
            <code className="text-sm text-primary mt-1 block">{provider.freeModel}</code>
          </div>
        )}

        <div className="mb-6">
          <h4 className="font-semibold mb-2 flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/20 text-primary text-sm">1</span>
            طريقة الحصول على المفتاح:
          </h4>
          <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground pr-8">
            {provider.steps.map((step, idx) => (
              <li key={idx}>
                {step.includes("اللينك") ? (
                  <>
                    {step.split("اللينك")[0]}اللينك{" "}
                    <a href={provider.url} target="_blank" rel="noreferrer" className="text-primary hover:underline font-medium">
                      من هنا
                    </a>
                    {step.split("اللينك")[1]?.replace("اللي فوق.", "")}
                  </>
                ) : (
                  step
                )}
              </li>
            ))}
          </ol>
        </div>

        <div className="bg-background p-4 rounded-md border">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/20 text-primary text-sm">2</span>
            حفظ وتفعيل المفتاح:
          </h4>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Label htmlFor={`key-${provider.id}`} className="sr-only">مفتاح الـ API</Label>
              <Input
                id={`key-${provider.id}`}
                type="password"
                placeholder="الصق المفتاح هنا..."
                value={key}
                onChange={(e) => setKey(e.target.value)}
                disabled={status === "loading"}
                className="font-mono text-left"
                dir="ltr"
              />
            </div>
            <Button 
              onClick={handleSave} 
              disabled={status === "loading" || !key.trim()}
              className="sm:w-32"
            >
              {status === "loading" ? "جاري التحقق..." : "تأكيد وحفظ"}
            </Button>
          </div>
          
          {status === "success" && (
            <div className="mt-3 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>{message}</span>
            </div>
          )}
          {status === "error" && (
            <div className="mt-3 flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="w-4 h-4" />
              <span>{message}</span>
            </div>
          )}
        </div>
      </div>
    </details>
  );
}

export default function SetupGuidePage() {
  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6" dir="rtl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-3">إزاي تجيب مفتاح API مجاني؟</h1>
        <p className="text-lg text-muted-foreground leading-relaxed">
          عشان تستخدم أدوات الذكاء الاصطناعي في ContentForge، محتاج تضيف &quot;مفتاح API&quot;. 
          <br />
          المفتاح ده عامل زي كلمة سر خاصة بيك بتسمحلك تتصل بالشركات زي جوجل أو OpenAI مجاناً (في حدود الاستخدام العادي).
          مش محتاج تملى كل الخانات، <strong>مفتاح واحد بس من أي شركة فيهم كفاية جداً عشان تبدأ!</strong>
        </p>
      </div>

      <div className="space-y-4">
        {providers.map((provider) => (
          <ProviderCard key={provider.id} provider={provider} />
        ))}
      </div>

      <div className="mt-8 p-6 bg-muted/30 rounded-xl border">
        <h3 className="font-semibold text-lg mb-2">معلومة مهمة:</h3>
        <p className="text-muted-foreground">
          المفاتيح دي بتتحفظ بشكل مشفر وآمن جداً على حسابك، ومحدش يقدر يشوفها. 
          تقدر تبدأ دلوقتي بشركة واحدة (زي Google Gemini لأنها مش بتحتاج بطاقة دفع)، 
          وفي المستقبل لو حبيت تضيف شركات تانية براحتك في أي وقت.
        </p>
      </div>
    </div>
  );
}
