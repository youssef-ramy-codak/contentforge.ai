<div align="center">

# 🚀 ContentForge

### AI Workspace for Content Creators

**Create better content faster using your own AI API keys.**

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?logo=supabase)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind](https://img.shields.io/badge/Tailwind-CSS-38BDF8?logo=tailwindcss)](https://tailwindcss.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](#-license)

</div>

---

## 📖 نظرة عامة (Overview)

**ContentForge** هي منصة SaaS حديثة مبنية بالكامل بالـ AI، مخصصة للـ Content Creators، الـ Marketers، الـ Freelancers، الـ YouTubers، الـ Agencies، والـ Social Media Managers.

الفكرة الأساسية اللي بتميز ContentForge عن أي أداة AI writing تانية هي إنها بتشتغل بنظام **BYOK (Bring Your Own API Key)** — يعني المستخدم بيربط الـ API Key بتاعه هو من عند الـ Provider اللي هو عايزه (Gemini, OpenAI, Claude... إلخ) بدل ما يدفع اشتراك شهري مشترك على المنصة.

ده بيدي المستخدم:
- تحكم كامل في التكلفة (Cost Control)
- خصوصية أعلى (Privacy)
- حرية اختيار الـ Model والـ Provider
- بدون Vendor Lock-in

المنصة بتوفر Dashboard جامد بيولّد منه المستخدم: YouTube Scripts، Shorts Ideas، Titles، Descriptions، Social Media Posts، Marketing Copy، وأنواع محتوى تانية كتير — باستخدام أكتر من AI Provider في نفس الوقت.

---

## 🎯 الجمهور المستهدف (Target Audience)

| الفئة | الاستخدام |
|---|---|
| 🎥 YouTubers | Scripts, Titles, Hooks |
| ✍️ Content Creators | محتوى يومي جاهز |
| 📱 Social Media Managers | Captions & Posts لكل المنصات |
| 🏢 Marketing Agencies | إدارة محتوى عملاء متعددين |
| 💼 Freelancers & Copywriters | تسريع الـ Workflow |
| 🚀 Startup Founders / Business Owners | محتوى تسويقي سريع |
| 🎓 Students & Developers | تلخيص، ترجمة، أفكار |

---

## ✨ المميزات الرئيسية (Main Features)

### 🧠 AI Content Generation
- YouTube Video Scripts
- Shorts Scripts
- Instagram Captions
- Facebook Posts
- LinkedIn Posts
- Twitter / X Posts
- Marketing Copy
- Product Descriptions
- Blog Articles
- SEO Content
- Video Hooks
- CTA Generator
- Hashtag Generator
- Rewrite Content
- Summarize Text
- Translate Content
- Brainstorm Ideas

### 🔐 Authentication
- Email Login / Signup
- Google OAuth Login
- Secure Authentication (Supabase Auth)
- Password Reset
- Session Management

### 🌍 Multi Language
- Arabic 🇪🇬
- English 🇬🇧
- لغات تانية جاية قريب (More languages planned)

### 🎛️ Dashboard
- AI Workspace
- History
- Provider Settings
- User Profile
- Preferences (Dark / Light Mode)

---

## 🔑 BYOK — Bring Your Own API Key

ده الـ Core Feature بتاع ContentForge. المستخدم مش بيدفع لـ ContentForge مقابل استخدام الـ AI؛ هو بيربط الـ API Key بتاعه من الـ Provider اللي هو مشترك فيه.

### ✅ المميزات
- تكلفة أقل (Lower Costs)
- خصوصية أعلى (Higher Privacy)
- تحكم كامل في الاستخدام (Full Usage Control)
- وصول لأحدث الموديلات فورًا (Latest Models)
- دعم أكتر من Provider في نفس الوقت
- بدون رسوم مخفية (No Hidden Fees)

---

## 🤖 الـ AI Providers المدعومة

| Provider | رابط الحصول على API Key |
|---|---|
| **Google Gemini** | [aistudio.google.com](https://aistudio.google.com/) |
| **OpenRouter** | [openrouter.ai](https://openrouter.ai/) |
| **OpenAI** | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| **Anthropic Claude** | [console.anthropic.com](https://console.anthropic.com/) |
| **Groq** | [console.groq.com/keys](https://console.groq.com/keys) |
| **Together AI** | [api.together.ai](https://api.together.ai/) |

> 💡 **ملحوظة:** كل اللي المستخدم محتاجه هو إنه يفتح حساب على الـ Provider، يجيب الـ API Key بتاعه، ويلزقه في صفحة **Provider Settings** جوه ContentForge — النظام هيتكفل بالباقي.

---

## 🛠️ Tech Stack

### Frontend
```
Next.js 15
React
TypeScript
Tailwind CSS
Framer Motion
```

### Backend & Database
```
Supabase (Backend + Auth + Storage)
PostgreSQL (Database)
```

### Deployment
```
Vercel
```

### قاعدة البيانات — الجداول الرئيسية
```
profiles         → بيانات المستخدمين
provider_keys    → الـ API Keys المشفرة لكل Provider
generations      → سجل المحتوى المولّد
usage            → إحصائيات الاستخدام
settings         → إعدادات كل مستخدم
```

---

## 🔒 الأمان (Security)

الأمان محور أساسي في بناء ContentForge:

- ✅ Supabase Authentication
- ✅ Row Level Security (RLS)
- ✅ Encrypted API Keys
- ✅ JWT Authentication
- ✅ Secure Server Actions
- ✅ Environment Variables محمية
- ✅ HTTPS إجباري
- ✅ Protected Routes

---

## 📁 هيكل المشروع (Folder Structure)

```
contentforge/
├── app/                 # Next.js App Router
├── components/          # UI Components
├── hooks/                # Custom React Hooks
├── lib/                  # Core libraries & helpers
├── providers/            # AI Providers integration logic
├── actions/              # Server Actions
├── utils/                 # Utility functions
├── types/                 # TypeScript types
├── public/                # Static assets
├── styles/                # Global styles
└── middleware.ts          # Auth & route protection
```

---

## ⚙️ Environment Variables

لازم تعمل ملف `.env.local` في روت المشروع وتحط فيه:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
ENCRYPTION_KEY=your_encryption_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

> ⚠️ **مهم جدًا:** متشاركش الـ `.env.local` أو أي مفتاح فيه على GitHub. تأكد إن `.env.local` موجود في `.gitignore`.

---

## 💻 التثبيت والتشغيل (Installation)

### 1️⃣ استنساخ المشروع (Clone Repository)
```bash
git clone https://github.com/your-username/contentforge.git
cd contentforge
```

### 2️⃣ تثبيت الـ Dependencies
```bash
npm install
```

### 3️⃣ إعداد الـ Environment Variables
```bash
cp .env.example .env.local
# افتح الملف واملأ البيانات
```

### 4️⃣ تشغيل السيرفر في وضع التطوير (Development)
```bash
npm run dev
```
هيشتغل على: `http://localhost:3000`

### 5️⃣ البناء والتشغيل في الإنتاج (Production)
```bash
npm run build
npm start
```

---

## 🚀 النشر (Deployment)

| الجزء | المنصة الموصى بها |
|---|---|
| Frontend / App | [Vercel](https://vercel.com/) |
| Backend / DB / Auth | [Supabase](https://supabase.com/) |

خطوات سريعة:
1. اربط الـ Repository بحساب Vercel.
2. ضيف الـ Environment Variables من إعدادات المشروع في Vercel.
3. اعمل Deploy.
4. اضبط الـ `NEXT_PUBLIC_APP_URL` على الدومين النهائي.

---

## 🧭 طريقة الاستخدام (Typical Workflow)

```mermaid
flowchart TD
    A[إنشاء حساب / تسجيل دخول] --> B[فتح Provider Settings]
    B --> C[اختيار AI Provider]
    C --> D[لصق الـ API Key]
    D --> E[حفظ الإعدادات]
    E --> F[فتح AI Workspace]
    F --> G[اختيار أداة المحتوى]
    G --> H[كتابة الـ Prompt]
    H --> I[توليد المحتوى]
    I --> J[نسخ أو تعديل النتيجة]
```

### بالتفصيل:
1. **إنشاء حساب** جديد أو تسجيل الدخول.
2. الدخول على **Provider Settings**.
3. اختيار الـ **AI Provider** اللي عايز تشتغل بيه.
4. لصق الـ **API Key** بتاعك.
5. حفظ الإعدادات.
6. فتح **AI Workspace**.
7. اختيار الأداة (Tool) المطلوبة — script, caption, ...إلخ.
8. كتابة الـ Prompt بتاعك.
9. الضغط على Generate.
10. نسخ أو تعديل النتيجة، وهتتحفظ تلقائيًا في الـ History.

---

## 🔄 مخطط سير العمل التقني (Content Generation Flow)

```mermaid
flowchart LR
    U[User] --> Auth[Authentication]
    Auth --> Dash[Dashboard]
    Dash --> Tool[Select Tool]
    Tool --> Prov[Choose Provider]
    Prov --> Key[Load API Key]
    Key --> Prompt[Send Prompt]
    Prompt --> Res[Receive AI Response]
    Res --> Show[Display Result]
    Show --> Hist[Save History]
```

---

## 📊 أهداف الأداء (Performance Goals)

- ⚡ سرعة استجابة عالية
- 📱 واجهة متجاوبة (Responsive) بالكامل
- 🔐 Authentication آمن
- 🪶 Frontend خفيف
- 🌐 API Requests محسّنة
- 📈 Architecture قابلة للتوسع (Scalable)

---

## 🗺️ خارطة الطريق المستقبلية (Future Roadmap)

- [ ] 🖼️ AI Image Generator
- [ ] 🎙️ AI Voice Generator
- [ ] 🎬 AI Video Generator
- [ ] 👥 Team Workspaces
- [ ] 💳 Billing System
- [ ] 🛒 Prompt Marketplace
- [ ] 🧩 Browser Extension
- [ ] 📱 Mobile Application
- [ ] 📚 Prompt Library
- [ ] 📊 Analytics Dashboard
- [ ] 🗓️ Content Calendar
- [ ] ⏰ Scheduled Publishing

---

## 📜 الرخصة (License)

هذا المشروع مرخّص تحت **MIT License** — استخدام مفتوح مع حرية التعديل والتوزيع.

---

## 👨‍💻 المطوّر (Developed By)

<div align="center">

### **Youssef Ramy (CODAK)**

Full Stack Developer | AI Developer | Creator

🌐 [Portfolio](https://youssef-ramy-codak.vercel.app/)

</div>

---

<div align="center">

**⭐ لو عجبك المشروع، متنساش تعمله Star على GitHub!**

</div>
