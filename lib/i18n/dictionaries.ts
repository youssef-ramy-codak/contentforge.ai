import { type LegalDictionary, legalEn, legalAr } from './legal';
export type Dictionary = {
  common: {
    appName: string;
    tagline: string;
    getStarted: string;
    logIn: string;
    logOut: string;
    pricing: string;
    features: string;
    workflow: string;
    dashboard: string;
    history: string;
    favorites: string;
    settings: string;
    billing: string;
    providers: string;
    publishing: string;
    publishingComposer: string;
    publishingConnections: string;
    publishingHistory: string;
    publishingSettings: string;
    search: string;
    save: string;
    cancel: string;
    delete: string;
    loading: string;
    errorGeneric: string;
    theme: string;
    language: string;
    light: string;
    dark: string;
    system: string;
    faq: string;
    seePricing: string;
    startFree: string;
    mostPopular: string;
    perMonth: string;
    annual: string;
    monthly: string;
    scrollHint: string;
    currency: string;
    saveAnnual: string;
    contact: string;
  };
  nav: {
    shortVideo: string;
    longVideo: string;
    socialPost: string;
  };
  auth: {
    welcomeBack: string;
    createAccount: string;
    email: string;
    password: string;
    fullName: string;
    forgotPassword: string;
    resetPassword: string;
    continueWithGoogle: string;
    noAccount: string;
    hasAccount: string;
    checkEmail: string;
    loginEyebrow: string;
    loginTitle: string;
    loginSubtitle: string;
    loginPanelTitle: string;
    loginPanelBody: string;
    trustTitle: string;
    trust1Title: string;
    trust1Body: string;
    trust2Title: string;
    trust2Body: string;
    trust3Title: string;
    trust3Body: string;
    orEmail: string;
    secureFooter: string;
    signupHook: string;
    signupHookCta: string;
  };
  marketing: {
    heroTitle: string;
    heroTitleLead: string;
    heroTitleAccent: string;
    heroSubtitle: string;
    heroBadge: string;
    seeWorkflow: string;
    startCreating: string;
    byokNote: string;
    featuresEyebrow: string;
    featuresTitle: string;
    featuresSubtitle: string;
    shortBody: string;
    longBody: string;
    socialBody: string;
    workflowEyebrow: string;
    workflowTitle: string;
    workflowSubtitle: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    pricingEyebrow: string;
    pricingTitle: string;
    pricingSubtitle: string;
    freeName: string;
    freeTag: string;
    proName: string;
    proTag: string;
    agencyName: string;
    agencyTag: string;
    freeF1: string;
    freeF2: string;
    freeF3: string;
    freeF4: string;
    proF1: string;
    proF2: string;
    proF3: string;
    proF4: string;
    agencyF1: string;
    agencyF2: string;
    agencyF3: string;
    agencyF4: string;
    faqEyebrow: string;
    faqTitle: string;
    faq1Q: string;
    faq1A: string;
    faq2Q: string;
    faq2A: string;
    faq3Q: string;
    faq3A: string;
    whyEyebrow: string;
    whyTitle: string;
    ctaTitle: string;
    ctaSubtitle: string;
    footerNote: string;
  };
  legal: LegalDictionary;
};

export type Locale = "en" | "ar";

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    common: {
      appName: "ContentForge",
      tagline: "Forge content that ships.",
      getStarted: "Get started",
      logIn: "Log in",
      logOut: "Sign out",
      pricing: "Pricing",
      features: "Features",
      workflow: "How it works",
      dashboard: "Dashboard",
      history: "History",
      favorites: "Favorites",
      settings: "Settings",
      billing: "Billing",
      providers: "Provider Settings",
      publishing: "Content Studio",
      publishingComposer: "Composer",
      publishingConnections: "Connections",
      publishingHistory: "Publishing History",
      publishingSettings: "Publishing Settings",
      search: "Search",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      loading: "Loading…",
      errorGeneric: "Something went wrong. Please try again.",
      theme: "Theme",
      language: "Language",
      light: "Light",
      dark: "Dark",
      system: "System",
      faq: "FAQ",
      seePricing: "Explore pricing",
      startFree: "Start Creating Free",
      mostPopular: "Most popular",
      perMonth: "/mo",
      annual: "Annual",
      monthly: "Monthly",
      scrollHint: "Explore the product",
      currency: "EGP",
      saveAnnual: "Save with annual billing",
      contact: "Contact",
    },
    nav: {
      shortVideo: "Short Video Script",
      longVideo: "Long Video Script",
      socialPost: "Social Post",
    },
    auth: {
      welcomeBack: "Welcome back",
      createAccount: "Create your account",
      email: "Email",
      password: "Password",
      fullName: "Full name",
      forgotPassword: "Forgot password?",
      resetPassword: "Reset password",
      continueWithGoogle: "Continue with Google",
      noAccount: "Don't have an account?",
      hasAccount: "Already have an account?",
      checkEmail: "Check your email to continue.",
      loginEyebrow: "Secure access",
      loginTitle: "Your studio is ready. Pick up where you left off.",
      loginSubtitle:
        "Sign in to generate short scripts, YouTube drafts, and social posts — without starting from a blank page.",
      loginPanelTitle: "Craft that ships. Keys that stay yours.",
      loginPanelBody:
        "Built for creators who want structure and speed — without paying token markup to a middleman.",
      trustTitle: "Why creators trust us",
      trust1Title: "Your key. Your account.",
      trust1Body:
        "Bring your own AI key. We never sell tokens or sit between you and your provider bill.",
      trust2Title: "Encrypted by design",
      trust2Body:
        "Provider keys are encrypted at rest. Drafts and history stay isolated under your account.",
      trust3Title: "Start free. Upgrade later.",
      trust3Body:
        "Create an account in seconds, connect a key, and ship your first draft today.",
      orEmail: "or continue with email",
      secureFooter: "Encrypted · Bring-your-own-key · No token markup",
      signupHook: "New here? Your first publish-ready draft is minutes away.",
      signupHookCta: "Create a free account",
    },
    marketing: {
      heroTitle: "Command your content creation",
      heroTitleLead: "Command your",
      heroTitleAccent: "content creation",
      heroSubtitle:
        "The AI-powered studio built specifically for video creators and social managers. Generate professional scripts and posts in seconds, fully localized for English and Arabic audiences.",
      heroBadge: "Professional Studio Grade",
      seeWorkflow: "See the Workflow",
      startCreating: "Start Creating Free",
      byokNote:
        "Every plan is bring-your-own-key. You pay your AI provider directly — ContentForge never sells tokens.",
      featuresEyebrow: "Product",
      featuresTitle: "Three tools. Built with depth.",
      featuresSubtitle:
        "We don’t stretch into a dozen half-finished features. We sharpen the three formats creators ship every week.",
      shortBody:
        "Retention-first scripts for TikTok, Reels, and Shorts — timed hooks, clear beats, and endings that earn the next watch.",
      longBody:
        "YouTube structure that holds attention: hook, intro, numbered sections, examples, recap, and a deliberate close.",
      socialBody:
        "Platform-native posts with control over tone, length, emoji density, hashtags, and CTA — written to feel human.",
      workflowEyebrow: "Process",
      workflowTitle: "From brief to draft in three moves",
      workflowSubtitle:
        "You never write a prompt. You configure the outcome — ContentForge composes the system instructions.",
      step1Title: "Choose the format",
      step1Body:
        "Short video, long video, or social post. Each tool opens with settings that match how that format actually works.",
      step2Title: "Define voice and language",
      step2Body:
        "Set output language or Arabic dialect, platform, tone, audience, and structure — so the draft sounds intentional.",
      step3Title: "Generate, save, ship",
      step3Body:
        "Copy what you need, keep a searchable history, and return to any draft without rebuilding the brief from scratch.",
      pricingEyebrow: "Plans",
      pricingTitle: "Pay for the platform. Not for AI tokens.",
      pricingSubtitle:
        "Subscriptions unlock history depth, exports, and seats. Model usage stays on your provider account.",
      freeName: "Free",
      freeTag: "Validate the workflow",
      proName: "Pro",
      proTag: "For creators who publish weekly",
      agencyName: "Agency",
      agencyTag: "For teams shipping together",
      freeF1: "All three tools included",
      freeF2: "One connected AI provider",
      freeF3: "Last 5 conversations retained",
      freeF4: "Copy-to-clipboard export",
      proF1: "Up to 99 connected providers",
      proF2: "Full conversation history with search",
      proF3: "Export to Markdown",
      proF4: "Priority support",
      agencyF1: "Everything in Pro",
      agencyF2: "Higher generation quota",
      agencyF3: "Priority support",
      agencyF4: "Early access to new features",
      faqEyebrow: "Clarity",
      faqTitle: "Answers before you commit",
      faq1Q: "Do I need my own AI API key?",
      faq1A:
        "Yes. ContentForge is bring-your-own-key on Free, Pro, and Agency. You connect OpenAI, Gemini, or another supported provider and pay them directly for generation.",
      faq2Q: "Which languages can I generate in?",
      faq2A:
        "English, plus Arabic in Modern Standard, Egyptian, Saudi/Gulf, Levantine, and Moroccan — selected per generation, independent of the app interface language.",
      faq3Q: "Can I review the product before creating an account?",
      faq3A:
        "Absolutely. This page walks through features, workflow, and pricing. Create an account when you’re ready to connect a key and generate.",
      whyEyebrow: "Why ContentForge",
      whyTitle: "Why creators choose ContentForge",
      ctaTitle: "Your next draft shouldn’t start from zero.",
      ctaSubtitle:
        "Open a free account, connect your provider key, and generate your first piece in minutes.",
      footerNote: "ContentForge — forge content that ships.",
    },
    legal: legalEn,
  },
  ar: {
    common: {
      appName: "ContentForge",
      tagline: "محتوى جاهز للنشر — من أول مسودة.",
      getStarted: "ابدأ الآن",
      logIn: "تسجيل الدخول",
      logOut: "تسجيل الخروج",
      pricing: "الأسعار",
      features: "المميزات",
      workflow: "كيف يعمل",
      dashboard: "لوحة التحكم",
      history: "السجل",
      favorites: "المفضلة",
      settings: "الإعدادات",
      billing: "الفوترة",
      providers: "إعدادات المزود",
      publishing: "استوديو المحتوى",
      publishingComposer: "المنشئ",
      publishingConnections: "الربط",
      publishingHistory: "سجل النشر",
      publishingSettings: "إعدادات النشر",
      search: "بحث",
      save: "حفظ",
      cancel: "إلغاء",
      delete: "حذف",
      loading: "جاري التحميل…",
      errorGeneric: "حدث خطأ. حاول مرة أخرى.",
      theme: "المظهر",
      language: "اللغة",
      light: "فاتح",
      dark: "داكن",
      system: "تلقائي",
      faq: "الأسئلة الشائعة",
      seePricing: "استعرض الأسعار",
      startFree: "ابدأ الإنشاء مجاناً",
      mostPopular: "الأكثر طلباً",
      perMonth: "/شهرياً",
      annual: "سنوي",
      monthly: "شهري",
      scrollHint: "اكتشف المنصة",
      currency: "ج.م",
      saveAnnual: "وفّر مع الفوترة السنوية",
      contact: "تواصل معنا",
    },
    nav: {
      shortVideo: "سكربت فيديو قصير",
      longVideo: "سكربت فيديو طويل",
      socialPost: "منشور اجتماعي",
    },
    auth: {
      welcomeBack: "مرحباً بعودتك",
      createAccount: "أنشئ حسابك",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      fullName: "الاسم الكامل",
      forgotPassword: "نسيت كلمة المرور؟",
      resetPassword: "إعادة تعيين كلمة المرور",
      continueWithGoogle: "المتابعة عبر Google",
      noAccount: "ليس لديك حساب؟",
      hasAccount: "لديك حساب بالفعل؟",
      checkEmail: "تحقق من بريدك الإلكتروني للمتابعة.",
      loginEyebrow: "دخول آمن",
      loginTitle: "استوديوك جاهز. كمّل من حيث توقفت.",
      loginSubtitle:
        "سجّل دخولك لتوليد سكربتات قصيرة، مسودات يوتيوب، ومنشورات اجتماعية — بدون صفحة بيضاء من جديد.",
      loginPanelTitle: "حرفة تنشر. ومفاتيحك تبقى لك.",
      loginPanelBody:
        "مصمّمة لصنّاع المحتوى الذين يريدون هيكلة وسرعة — دون دفع هامش توكنات لوسيط.",
      trustTitle: "لماذا يثق بنا صنّاع المحتوى",
      trust1Title: "مفتاحك. حسابك.",
      trust1Body:
        "أحضر مفتاحك. لا نبيع توكنات، ولا نقف بينك وبين فاتورة مزودك.",
      trust2Title: "تشفير من الأساس",
      trust2Body:
        "مفاتيح المزودين تُشفَّر عند التخزين. مسوداتك وسجلك معزولان تحت حسابك.",
      trust3Title: "ابدأ مجاناً. ارتقِ لاحقاً.",
      trust3Body:
        "أنشئ حساباً خلال ثوانٍ، اربط مفتاحاً، وانشر أول مسودة اليوم.",
      orEmail: "أو المتابعة بالبريد",
      secureFooter: "اتصال مشفّر · أحضر مفتاحك · بلا هامش على التوكنات",
      signupHook: "جديد هنا؟ أول مسودة جاهزة للنشر على بُعد دقائق.",
      signupHookCta: "أنشئ حساباً مجانياً",
    },
    marketing: {
      heroTitle: "تحكّم في صناعة محتواك",
      heroTitleLead: "تحكّم في",
      heroTitleAccent: "صناعة محتواك",
      heroSubtitle:
        "استوديو ذكاء اصطناعي مُصمَّم خصيصاً لصنّاع الفيديو ومديري المنصات الاجتماعية. أنشئ سكربتات ومنشورات احترافية خلال ثوانٍ — بالعربية والإنجليزية.",
      heroBadge: "جودة استوديو احترافية",
      seeWorkflow: "شاهد آلية العمل",
      startCreating: "ابدأ الإنشاء مجاناً",
      byokNote:
        "كل الخطط بنظام «أحضر مفتاحك». تدفع لمزود الذكاء الاصطناعي مباشرة — وContentForge لا تبيع توكنات.",
      featuresEyebrow: "المنتج",
      featuresTitle: "ثلاث أدوات. بعمق احترافي.",
      featuresSubtitle:
        "لا نشتّت الجهد على عشر ميزات سطحية. نُتقن الصيغ الثلاث التي ينشرها صنّاع المحتوى أسبوعياً.",
      shortBody:
        "سكربتات مبنية على الاحتفاظ بالمشاهد لتيك توك وريلز وشورتس: هوك قوي، إيقاع موقّت، ونهاية تدفع للمشاهدة التالية.",
      longBody:
        "هيكل يوتيوب يحافظ على الانتباه: هوك، مقدمة، أقسام مرقّمة، أمثلة، تلخيص، وخاتمة مقصودة.",
      socialBody:
        "منشورات تناسب كل منصة — مع تحكم كامل في النبرة، الطول، الإيموجي، الهاشتاج، ودعوة الإجراء — بصياغة تبدو بشرية.",
      workflowEyebrow: "الآلية",
      workflowTitle: "من الفكرة إلى المسودة… بثلاث خطوات",
      workflowSubtitle:
        "لن تكتب برومبتاً يدوياً. تضبط النتيجة المطلوبة — وContentForge تبني تعليمات النظام باحتراف.",
      step1Title: "اختر الصيغة",
      step1Body:
        "فيديو قصير، فيديو طويل، أو منشور اجتماعي. كل أداة تفتح بإعدادات تناسب طبيعة هذا المحتوى.",
      step2Title: "حدّد الصوت واللغة",
      step2Body:
        "اختر لغة الإخراج أو اللهجة العربية، المنصة، النبرة، الجمهور، والهيكل — لتخرج المسودة بصوت واضح ومقصود.",
      step3Title: "ولّد… احفظ… انشر",
      step3Body:
        "انسخ ما تحتاجه، احتفظ بسجل قابل للبحث، وعُد لأي مسودة دون إعادة بناء الطلب من الصفر.",
      pricingEyebrow: "الباقات",
      pricingTitle: "تدفع مقابل المنصة — لا مقابل التوكنات.",
      pricingSubtitle:
        "الاشتراك يفتح عمق السجل، التصدير، والمقاعد. استهلاك النماذج يبقى على حساب مزودك.",
      freeName: "مجاني",
      freeTag: "لتجربة آلية العمل",
      proName: "Pro",
      proTag: "لناشري المحتوى بانتظام",
      agencyName: "Agency",
      agencyTag: "للفرق التي تنشر معاً",
      freeF1: "الأدوات الثلاث كاملة",
      freeF2: "مزود ذكاء اصطناعي واحد",
      freeF3: "آخر 5 محادثات محفوظة",
      freeF4: "تصدير بالنسخ",
      proF1: "حتى 99 مزود ذكاء اصطناعي",
      proF2: "كل سجل المحادثات مع بحث",
      proF3: "تصدير Markdown",
      proF4: "دعم ذو أولوية",
      agencyF1: "كل ميزات Pro",
      agencyF2: "حصة توليد أكبر",
      agencyF3: "دعم ذو أولوية",
      agencyF4: "وصول مبكّر للميزات الجديدة",
      faqEyebrow: "وضوح",
      faqTitle: "إجابات قبل أن تبدأ",
      faq1Q: "هل أحتاج مفتاح API خاص بي؟",
      faq1A:
        "نعم. ContentForge تعتمد «أحضر مفتاحك» في الباقات كافة. تربط OpenAI أو Gemini أو مزوداً مدعوماً آخر، وتدفع للمزود مباشرة مقابل التوليد.",
      faq2Q: "بأي لغات يمكنني التوليد؟",
      faq2A:
        "الإنجليزية، والعربية بالفصحى والمصرية والسعودية/الخليجية والشامية والمغربية — تُختار مع كل عملية توليد، مستقلة عن لغة واجهة التطبيق.",
      faq3Q: "هل يمكنني استعراض المنصة قبل إنشاء حساب؟",
      faq3A:
        "بالتأكيد. هذه الصفحة تعرض المميزات وآلية العمل والأسعار. أنشئ حساباً عندما تكون جاهزاً لربط مفتاحك وبدء التوليد.",
      whyEyebrow: "لماذا ContentForge",
      whyTitle: "ليه تختار ContentForge",
      ctaTitle: "مسودتك القادمة لا يجب أن تبدأ من الصفر.",
      ctaSubtitle:
        "افتح حساباً مجانياً، اربط مفتاح المزود، وأنشئ أول محتوى خلال دقائق.",
      footerNote: "ContentForge — محتوى جاهز للنشر.",
    },
    legal: legalAr,
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries.en;
}

export function isRtl(locale: Locale): boolean {
  return locale === "ar";
}
