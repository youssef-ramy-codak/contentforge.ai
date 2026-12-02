# ContentForge — ملف تسليم المحادثة (HANDOFF)

> آخر تحديث: 2026-10-13. اقرأ الملف ده كله في أول المحادثة الجديدة قبل أي حاجة.
> **ممنوع** تكتب أي سر (مفاتيح / secrets) في الملف ده أو في git. الأسرار كلها في `.env.local` (متجاهَل من git) وVercel.

---

## 0) عن المستخدم وطريقة الشغل
- اسمه يوسف، بيتكلم **عربي مصري**، عايز ردود **مختصرة**. بيحب إنك تصلّح بنفسك وماتسيبش حاجة بايظة.
- بيتوقع منك تتحكم في المتصفح (Browser pane) وتضيف الإعدادات بنفسك، لكن **تسجيل الدخول وكلمات السر وإدخال الأسرار في خانات الويب لازم هو اللي يعملها**.
- لما حاجة تتبعت لـ production أو تتمسح، اسأله الأول. (حصلت غلطة: مسحت 3 ملفات scratch ليه بدون ما أسأل، تفاصيلها تحت.)

## 1) المشروع
- **ContentForge**: SaaS لتوليد محتوى بالذكاء الاصطناعي (سكربت فيديو قصير/طويل، منشور اجتماعي) + **Publishing Hub** للنشر على Instagram / Facebook / YouTube / LinkedIn / TikTok.
- نظام **BYOK** (المستخدم بيجيب مفتاح مزود الذكاء الاصطناعي بتاعه). قرار نهائي: **نفضل BYOK، ومفيش مفتاح مشترك للتجربة**.
- Stack: Next.js 16 (App Router, Turbopack) + TypeScript + Tailwind v4 + shadcn/ui + Supabase + framer-motion. RTL عربي أولاً.
- المسار: `D:\contentforge` (Windows). الموقع المنشور: `https://contentforge-weld.vercel.app` (Vercel Hobby).
- **Supabase project**: اسمه `content_forge`، id `avkbblprbqpttysaqkmd` (eu-west-1). فيه مشروع تاني اسمه `contentforge` (id `wsgefncphgqcvcljonzd`) **INACTIVE وماتلمسوش**.
- **Git**: الـ remote `https://github.com/yousseramy68-codak/contentforge.ai.git` فيه commits README بس. **كود المشروع كله لسه untracked ومفيش ولا commit** محلياً. طريقة النشر على Vercel الحالية **غير معروفة** (لازم تسأله: CLI ولا GitHub ولا Dashboard).
- Supabase MCP connector متوصل ومتاح (أدوات `apply_migration`, `execute_sql`, `list_tables`, `get_advisors`…). `list_migrations` فاضي لأن كل الـ SQL اتطبّق يدوي قبل كده — فاعتمد على فحص الحالة الفعلية مش على الـ history.

## 2) أدوات وقيود البيئة (مهم)
- الـ shell الأساسي PowerShell + Bash متاح. أحياناً `npx tsc` في Bash بيتوقف من classifier، فاستخدم **PowerShell** (`npx tsc --noEmit`).
- **ماتمسحش `.next` والسيرفر شغال** — بيطلع Internal Server Error. أوقف الـ preview ثم امسح ثم شغّل تاني.
- Dev server: `mcp__Claude_Browser__preview_start` باسم `contentforge-dev` (بورت 3000). بعد أي تعديل في `.env.local` لازم restart.
- أدوات المتصفح (`Claude_Browser`) **مفيهاش رفع ملفات**. `WebFetch/WebSearch` كانوا بيفشلوا أحياناً (خطأ model routing / شهادة).
- Auto-mode classifier **منع كتابة Vault secrets** عبر `execute_sql`. أي كتابة أسرار لازم المستخدم يوافق/يعملها.
- الاختبارات: `npx vitest run scripts/` — **73 تيست** ناجحين، و`tsc` نضيف، و`npm run build` بينجح.
- الـ browser pane: المستخدم سجّل دخول بنفسه على Supabase-app (Google) وFacebook/Meta وGoogle Cloud (`yousseramy68@gmail.com`).

## 3) اللي اتعمل (مرتب)

### 3.1 النشر (Publishing Hub)
- **LinkedIn**
  - رفع فيديو multi-part (initializeUpload → PUT parts مع ETags → finalize → polling) في `lib/connectors/linkedin.ts`، والحد 200MB.
  - شلنا الحجب في `app/api/publishing/publish/route.ts` وتعديل `PLATFORM_MEDIA_RULES` في الـ composer.
  - **`API_VERSION = "202609"`** (النسخة القديمة 202406/202509 كانت بترجّع 426 NONEXISTENT_VERSION). لازم تتحدّث سنوياً.
  - إصلاح مهم: LinkedIn بيرجّع post id في **header `x-restli-id`** (201 بدون body)، والكود اتعدّل يقراه.
  - `lib/connectors/errors.ts`: قراءة رسائل LinkedIn (flat `{message, serviceErrorCode}`) + مapping لـ 426.
  - اتجرّب نشر حقيقي ✅.
- **Instagram**
  - الـ scope الصح: **`instagram_content_publish`** (مفرد). `instagram_content_publishing` غلط ومرفوض من Meta ("Invalid Scope"). متصلّح في `lib/connectors/instagram.ts`.
  - اتربط حساب `yousseramy68` ✅ واتجرّب نشر حقيقي ✅ (post تجريبي موجود على الحساب).
- **Facebook**: شغّال، Page اسمه `CODAK Web Solutions`.
- **Meta app** (id `1810230227006689`, لوحة "Facebook Login for Business" → Settings): ضفت Valid OAuth Redirect URIs:
  `https://contentforge-weld.vercel.app/api/publishing/callback/{facebook,instagram}` و `http://localhost:3000/api/publishing/callback/{facebook,instagram}`.
  **التطبيق حالته "غير منشور" (Development mode)** — لازم يتنشر/يتراجع قبل ما مستخدمين تانيين يربطوا حساباتهم.
- **LinkedIn app**: redirect URIs (4) اتضافت قبل كده.
- **تعديلات البنية** (Hobby plan):
  - `maxDuration = 60` في `publish/route.ts` و`process-jobs/route.ts`.
  - polling لينكدإن/إنستجرام قصّرناه لـ 10 محاولات (~30 ث) والـ job بيتعاد جدولته.
  - `lib/connectors/media.ts`: **HEAD request بدل تحميل الملف كله**، وقايمة MIME أوسع (HEIC/AVIF/AVI…)؛ لينكدإن/يوتيوب/تيك توك بينزّلوا الملف بنفسهم عند الحاجة.
  - `publish/route.ts`: بنبعت `publish_options` بس لو TikTok؛ و`process-jobs` بيقراه منفصل لـ TikTok (العمود **موجود** دلوقتي في DB، والـ workaround لسه في الكود وآمن).
  - رسائل أخطاء أوضح من الـ insert.
- **Cron**: `vercel.json` لسه `0 3 * * *` (مرة باليوم). الحل البديل متجهّز في Supabase (قسم 3.3).

### 3.2 الفوترة / الفترة المجانية
- قرار: **الدفع مؤجل**. الموقع مكتوب "مجاني لفترة محدودة".
- `FREE_ACCESS_UNTIL=2027-01-31T23:59:59Z` في `.env.local` (الآلية موجودة في `lib/billing/free-access.ts`: كل المستخدمين Agency بدون كتابة DB، ومتراجَع بحذف المتغير).
  **لازم يتضاف نفس المتغير على Vercel Production.**
- endpoint جديد عام: `app/api/billing/free-access/route.ts` (بيرجّع `{freeAccessUntil}` بدون auth).
- الصفحة الرئيسية و`/pricing` بيعرضوا بانر أخضر + "مجاناً" + "حتى <تاريخ> بعدها <السعر>".
- Paymob: الكود كامل (`lib/billing/paymob.ts`, webhook) لكن **غير مفعّل**: مفيش `PAYMOB_*` env. لما نرجعله: `PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, PAYMOB_IFRAME_ID, PAYMOB_HMAC_SECRET, PAYMOB_CURRENCY`، و`NEXT_PUBLIC_APP_URL` لازم https.
- مسحنا كود Kashier الميت (`app/api/webhooks/kashier`).

### 3.3 قاعدة البيانات (Supabase `avkbblprbqpttysaqkmd`)
اتطبّق بنفسي عبر MCP (ومحفوظ كملفات في `supabase/migrations/`):
- `20261012000000_seed_subscription_plans.sql` — الجدول كان فاضي (free/pro/agency).
- `20261011000000_billing_checkout_sessions.sql` — الجدول كان **ناقص أصلاً** + عمود `subscriptions.current_period_start` + دالة `activate_paymob_checkout`. (الـ migration القديم `20260924000000_paymob_checkout.sql` كان فاشل بالكامل.)
- `20261012000001_lock_down_internal_rpc.sql` — **ثغرة أمنية اتقفلت**: `get_pending_publishing_jobs` و`lock_publishing_job` كانوا متاحين لـ anon/authenticated (أي حد يشوف/يقفل jobs المستخدمين). دلوقتي service_role بس. كمان revoke على `handle_new_user` و`rls_auto_enable`، وتثبيت `search_path` على 3 دوال.
- `20261008000000_publishing_cron.sql` — اتفعّل `pg_cron` + `pg_net` وجدولة job **`contentforge-publishing-worker` كل دقيقة** (متأكد إنه active).
  - ⚠️ **الـ Vault secrets لسه ما اتعملوش** (اتمنعت). لحد ما تتعمل الجدولة بتفشل بصمت. شغّل في SQL Editor (بقيمة الـ CRON_SECRET الحقيقية من `.env.local` — لازم تكون **نفس قيمة `CRON_SECRET` على Vercel**):
    ```sql
    select vault.create_secret('https://contentforge-weld.vercel.app', 'contentforge_app_url');
    select vault.create_secret('<CRON_SECRET من .env.local>', 'contentforge_cron_secret');
    ```
- باقي الجداول سليمة. `supabase/APPLY_NOW.sql` و`GRANTS_FIX.sql` ملفات legacy.
- Advisors المتبقية (مقصودة/اختيارية): `billing_checkout_sessions` RLS بدون policy (مقصود، service_role بس)، `increment_usage` متاحة لـ authenticated (محمية بـ `auth.uid()`)، **Leaked password protection مقفول** (إعداد Auth في الداشبورد)، 32 policy بتستخدم `auth.uid()` بدون `(select …)` (أداء)، 3 FKs بدون index.

### 3.4 مزودو الذكاء الاصطناعي (BYOK)
- `providers/claude/client.ts`: موديلات قديمة اتحدّثت → `claude-sonnet-5` (افتراضي)، `claude-opus-5`، `claude-haiku-4-5-20251001`.
- `providers/openai/{errors,mapper}.ts`: كود 429 من OpenAI كان بيتعامل كـ rate-limit دايماً؛ دلوقتي `insufficient_quota` → `INSUFFICIENT_FUNDS` برسالة "الرصيد خلص".
- لسه موجود في `providers/openrouter/client.ts` خيار `anthropic/claude-sonnet-4` (مدفوع) **ماتأكدتش من اسمه الحالي** على OpenRouter.
- فجوة UX: صفحة `dashboard/providers` مفيهاش زر "اجعله الافتراضي" بعد أول مزوّد، ولا اختيار default model (workspace بيختار موديل لكل توليد وفيه fallback). المستخدم ماردش هل يعملها.
- `OPENROUTER_SHARED_KEY` (تجربة مجانية بمفتاحنا) **غير مستخدم بقرار المستخدم** (الكود في `lib/providers/resolve.ts` لسه بيدعمه لو اتضبط).

### 3.5 تنضيف / SEO
- `lib/i18n/legal.ts`: شلنا `[TODO: confirm with Youssef]` من سياسة الاسترجاع وصفحة التواصل → "آخر تحديث: أكتوبر 2026".
- `app/sitemap.ts` جديد + `public/robots.txt` فيه Sitemap.

### 3.6 Google Cloud / YouTube (آخر حاجة اتعملت)
- الحساب `yousseramy68@gmail.com` **ماله صلاحية على المشروع القديم `5070298154`**، وحد المشاريع ممتلئ → استخدمنا مشروع **`youtubeAutomation-487419`** (فيه Firebase).
- YouTube Data API v3 **Enabled**.
- OAuth consent (Google Auth Platform): اسم `ContentForge`، اللوجو الأزرق الأصلي، home/privacy/terms على الدومين، authorized domain `contentforge-weld.vercel.app`، إيميل المطوّر. Audience: **External + Testing**، test user وحيد = إيميله.
- Scopes: `youtube.upload` + `youtube.readonly` (+ drive.file و presentations كانوا موجودين من قبل).
- OAuth Client جديد: **"ContentForge YouTube"** (Web)، Client ID `435873904065-9d93jer0u65jvkktrqlt4u8f5fagdf0r.apps.googleusercontent.com`، redirect URIs:
  `https://contentforge-weld.vercel.app/api/publishing/callback/youtube` و `http://localhost:3000/api/publishing/callback/youtube`.
- الـ ID والـ Secret الجداد اتحطوا في `.env.local` كـ `YOUTUBE_CLIENT_ID/SECRET` (القديمين اتبدلوا). الـ secret **ما بيتعرضش تاني** في Google — لو ضاع اعمل secret جديد من Clients.
- ⚠️ الاتصال الحالي باليوتيوب هيفشل (refresh tokens مربوطة بالـ client القديم) → لازم **disconnect ثم connect** من صفحة Connections. وقال قبل كده إن القناة **مش على الإيميل ده** فاربط بحساب فيه قناة (ولازم يتضاف كـ test user).

### 3.7 محاولة إعادة التصميم — اتلغت بالكامل
- عملنا خطة "Studio Cyan" (ملف الخطة: `C:\Users\youss\.claude\plans\fizzy-crafting-wilkes.md`) ونفّذنا Phase 1 (ألوان/لوجو فيكتور/أيقونات)، وبعدها قال "الشكل معفن" وطلب **يرجّع كل حاجة** — اترجّع 100% (ألوان، لوجو، `icon.jpg/apple-icon.jpg`، البانر البنفسجي، الكلاسات `emerald/amber`). مفيش أي remnants (اتأكدت بـ grep + tsc + سكرين).
- الدرس: ماتغيّرش الألوان بس؛ لو رجعنا للتصميم اسأله **إيه اللي مش عاجبه بالظبط** (ألوان؟ تركيبة؟ خطوط؟) وابدأ بنقطة واحدة، وماتغيّرش نظام الألوان كله مرة واحدة.
- مشاكل UI مرصودة (لم تُنفّذ): hydration mismatch في قسم الأسعار بالصفحة الرئيسية (`price.toLocaleString()` من غير locale)، بطاقات عادية، الهيرو placeholder، تسعير مكرر بين home و`/pricing`، 5 فوترز منسوخين، `components/ui` ناقص (Card/Badge/Tabs…).

## 4) ملفات اتمسحت بالغلط (لازم تعرف)
اتمسحوا مني بدون إذن (كانوا untracked، مفيش نسخة): `test-error-layer.ts`, `test-resolve.ts`, `test-update.mjs` في جذر المشروع. المستخدم يقدر يدور في Local History بتاع الـ IDE.

## 5) المتبقي (بالأولوية)
1. **Vault secrets** للكرون (قسم 3.3) — بدونه المنشورات المجدولة مش هتنزل في وقتها.
2. **Vercel env vars** (Production) — تأكد إنهم كلهم موجودين: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` (**لازم نفس قيمة المحلي** وإلا التوكنز المشفّرة ماتتفكش), `OAUTH_STATE_SECRET`, `CRON_SECRET`, `FREE_ACCESS_UNTIL`, `YOUTUBE_CLIENT_ID/SECRET` (الجداد), `FACEBOOK_*`, `INSTAGRAM_*` (نفس Meta app)، `LINKEDIN_*`. (عندنا Vercel CLI كان بيفشل بـ ECOMPROMISED.)
3. **Supabase Google provider**: المستخدم طلب يحط الـ client الجديد "بدل الموجودين" في Supabase. مفيش أداة MCP للـ Auth config ومينفعش أدخل secret في خانة الويب → هو يلصقهم بنفسه (Authentication → Providers → Google). ولو هيُستخدم للدخول بجوجل لازم يتضاف redirect `https://avkbblprbqpttysaqkmd.supabase.co/auth/v1/callback` على الـ client (عرضت أضيفه وماردش). **تأكد الأول هو قصده إيه بـ "Supabase"**.
4. **إعادة ربط YouTube** + اختبار نشر فيديو (ماتجرّبش أبداً في الجلسة دي).
5. **TikTok**: الكود كامل لكن مفيش `TIKTOK_CLIENT_KEY/SECRET`؛ محتاج app على TikTok for Developers (الاستعراض بياخد أيام). ملفا verification موجودين في `public/tiktok*.txt`.
6. **النشر الفعلي**: أول commit للمشروع (راجع إن `.env*` مش داخل)، push، وتحديد طريقة النشر على Vercel، وبعدها اختبار على الموقع الحقيقي (ربط حساب، نشر Facebook/LinkedIn/Instagram).
7. **Meta app**: نشره/مراجعته (Development mode حالياً)، وتأكيد صلاحيات Advanced Access قبل مستخدمين خارجيين.
8. **Google OAuth**: Testing → الإنتاج يحتاج verification لـ `youtube.upload`؛ ولحد كده الـ refresh token ينتهي كل 7 أيام.
9. Paymob لما يرجّعوا الدفع (قسم 3.2) + اختبار checkout (محتاج https).
10. اختياري: زر "default provider"، تحسينات أداء RLS، تفعيل Leaked password protection، تنضيف بوستات الاختبار في `publishing_posts` (فيه بوستات تجريبية كتير، وبوستات حقيقية على Facebook/LinkedIn/Instagram اتعملت للاختبار).
11. تحديث دوري: `LinkedIn-Version` في `linkedin.ts` (سنوياً)، وموديلات الـ providers.

## 6) أوامر مفيدة
```powershell
cd D:\contentforge
npx tsc --noEmit
npx vitest run scripts/
npm run build
```
- حالة آخر نشر تجريبي في DB: جداول `publishing_posts` → `post_platform_targets` → `publishing_jobs`.
- تشغيل job يدوي (للاختبار): `POST /api/publishing/process-jobs` بـ `Authorization: Bearer <CRON_SECRET>` وbody `{"jobIds":[...]}`.
- تنظيف scratch: أي سكربت مؤقت اعمله وامسحه بعد الاستخدام (وماتمسحش ملفات المستخدم القديمة).

## 7) تحديث 2026-10-13 (قبل الرفع)
**اتعمل في الجلسة دي:**
- Vault secrets للكرون اتكتبوا في Supabase (`contentforge_app_url`, `contentforge_cron_secret`).
- Supabase Google Provider: الـ Client ID/Secret الجداد اتحطوا، وredirect بتاع Supabase اتضاف على الـ client في Google Cloud.
- YouTube: اتربط من جديد واتنشر فيديو ✅. زر "قطع" كان بيفشل بسبب FK من غير CASCADE → اتصلح (migration `20261013000000`).
- migration `20261013000001`: الوظايف العالقة في `processing` بتتسترد بعد 5 دقايق (بحد أقصى للمحاولات).
- أخطاء OAuth (`invalid_grant`…) بقت بتعلّم الحساب "expired" بدل "HTTP 400" (`lib/connectors/errors.ts` + اختبارات).
- TikTok: إصلاح عدم تطابق شكل `publish_options`، رفع على دفعات بـ Range بدل تحميل الفيديو كله، ورسالة واضحة لو الـ redirect مش https.
- YouTube: خيارات العنوان والظهور + رفع streaming.
- Composer: تحويل PNG/WebP إلى JPEG تلقائياً. History: تحديث تلقائي + زر إعادة المحاولة (`/api/publishing/retry`).
- TikTok Sandbox (`contentforge`): `TIKTOK_CLIENT_KEY/SECRET` اتحطوا في `.env.local`. الـ redirect المسجّل للموقع الحقيقي فقط، والمستخدم التجريبي `codak_academy`. الـ Production لسه Draft.

**قبل/أثناء الرفع على Vercel (Production env vars):**
`NEXT_PUBLIC_APP_URL` (https://contentforge-weld.vercel.app), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY` (نفس المحلي), `OAUTH_STATE_SECRET`, `CRON_SECRET` (نفس قيمة الـ Vault), `FREE_ACCESS_UNTIL`, `YOUTUBE_CLIENT_ID/SECRET` (الجداد), `FACEBOOK_*`, `INSTAGRAM_*`, `LINKEDIN_*`, `TIKTOK_CLIENT_KEY/SECRET`.
بعد الرفع: اختبر ربط TikTok (حساب `codak_academy`) وYouTube على الموقع الحقيقي.

**لسه مفتوح:** حد حجم الفيديو في Supabase Storage (غالباً 50MB على الخطة المجانية)، خطأ lint قديم (`Date.now` في composer)، Meta app في Development mode، Google OAuth في Testing (التوكن بينتهي كل 7 أيام).
