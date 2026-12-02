"use client";

import { motion } from "framer-motion";
import { Quote, Star } from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { RevealItem } from "@/components/marketing/reveal";

/* ── Testimonial data (all Arabic) ── */

interface Testimonial {
  name: string;
  role: string;
  avatar: string;
  rating: number;
  quote: string;
}

const testimonials: Testimonial[] = [
  {
    name: "محمد الجندي",
    role: "صانع محتوى | ٢٥٠ ألف متابع",
    avatar: "https://ui-avatars.com/api/?name=محمد+الجندي&background=1d4ed8&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "أنا جربت كذا أداة قبل كده، بس ContentForge أول حاجة فهمتني إزاي اشتغل من غير ما أكون فاهم في API ولا حاجة. بقالي ٣ شهور بشتغل عليه وخلاني أنتج ضعف الكمية اللي كنت بطلعها قبل كده.",
  },
  {
    name: "نورا عبد الرحمن",
    role: "مخرجة فيديوهات قصيرة",
    avatar: "https://ui-avatars.com/api/?name=نورا+عبد+الرحمن&background=2563eb&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "السكريبتات بتاعة الـ Shorts بقيت بكتبها في دقايق بدل ساعات. العربية بتاعتي طلعت أحسن بكتير من ChatGPT لما جربته، حاسس إن الأداة فاهمة اللهجة المصرية صح.",
  },
  {
    name: "أحمد سعيد",
    role: "مسوق إلكتروني",
    avatar: "https://ui-avatars.com/api/?name=أحمد+سعيد&background=3b82f6&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "كنت بدفع فلوس كتير في أدوات تانية وفجأة لقيت ContentForge بيقولي أجيب مفتاحي الخاص وادفع بسعر التكلفة. الموضوع وفر عليا أكتر من ٧٠% من مصاريف الشهر. بجد حاجة تتحط في دماغك.",
  },
  {
    name: "سارة هاني",
    role: "مقدمة برامج يوتيوب",
    avatar: "https://ui-avatars.com/api/?name=سارة+هاني&background=1e40af&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "أنا مش فنية خالص، أول ما سمعت كلمة API خفت. لكن الخطوات اللي في الموقع واضحة جداً وخلال ٥ دقايق كنت شغالة. دلوقتي عندي جدول محتوى كامل من غير تعب.",
  },
  {
    name: "كريم مصطفى",
    role: "كاتب محتوى | وكالة إعلانات",
    avatar: "https://ui-avatars.com/api/?name=كريم+مصطفى&background=2563eb&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "فريقي بيستخدم ContentForge يومياً للبوستات والسكريبتات. التوفير في الوقت شيء لا يُصدق — اللي كنا بنعمله في ٤ ساعات بنعمله دلوقتي في ٤٠ دقيقة. والتقييم بالجنيه المصري حاجة تريح القلب.",
  },
  {
    name: "دينا محمود",
    role: "مؤثرة على تيك توك وسناب شات",
    avatar: "https://ui-avatars.com/api/?name=دينا+محمود&background=3b82f6&color=fff&bold=true&size=96&format=png",
    rating: 5,
    quote: "أكتر حاجة عجبتني إني بقدر أستخدم الموديل اللي أنا عايزاه مش مضطرة استخدم حاجة معينة. وجوجل جيميني كان مجاني واشتغل معايا على طول. لو عايز حد يشرحلك كأنك بتسأل صاحبك — ده ContentForge.",
  },
];

/* ── Single Testimonial Card ── */

function TestimonialCard({ item, index }: { item: Testimonial; index: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2, margin: "0px 0px -40px 0px" }}
      transition={{ delay: index * 0.1, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="group relative flex flex-col rounded-2xl border border-border/80 bg-card/60 p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_12px_40px_-16px_color-mix(in_oklab,var(--primary)_25%,transparent)]"
    >
      {/* Quote icon decoration */}
      <Quote className="absolute end-3 top-3 h-8 w-8 text-primary/8 sm:h-10 sm:w-10" />

      {/* Stars */}
      <div className="mb-4 flex items-center gap-0.5" dir="ltr">
        {Array.from({ length: item.rating }).map((_, i) => (
          <Star
            key={i}
            className="h-4 w-4 fill-primary text-primary transition-transform duration-200 group-hover:scale-110"
            style={{ transitionDelay: `${i * 30}ms` }}
          />
        ))}
      </div>

      {/* Quote */}
      <blockquote className="relative z-10 flex-1 text-[0.9rem] leading-[1.85] text-muted-foreground">
        <p>&ldquo;{item.quote}&rdquo;</p>
      </blockquote>

      {/* Author */}
      <div className="mt-5 flex items-center gap-3 border-t border-border/60 pt-4">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-primary/20 shadow-[0_0_0_2px_var(--background)] ring-2 ring-primary/10 transition-all duration-300 group-hover:ring-primary/30">
          <img
            src={item.avatar}
            alt={item.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {item.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">{item.role}</p>
        </div>
      </div>
    </motion.article>
  );
}

/* ── Section ── */

export function Testimonials() {
  const { locale } = useI18n();
  const isAr = locale === "ar";

  return (
    <section className="relative overflow-hidden border-t border-border/80 py-16 sm:py-24">
      {/* Subtle background glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_color-mix(in_oklab,var(--primary)_8%,transparent),_transparent_60%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <RevealItem>
          <p
            className={`text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-primary ${
              isAr ? "text-center" : ""
            }`}
          >
            {isAr ? "آراء العملاء" : "Testimonials"}
          </p>
          <h2
            className={`font-display mt-3 text-[1.65rem] font-semibold leading-[1.2] tracking-tight text-foreground sm:text-[2.25rem] sm:leading-[1.15] ${
              isAr ? "text-center" : ""
            }`}
          >
            {isAr
              ? "المحتوى اللي بيشتغل فعلاً"
              : "Content that actually works"}
          </h2>
          <p
            className={`mx-auto mt-3 max-w-2xl text-[0.95rem] leading-[1.85] text-muted-foreground ${
              isAr ? "text-center" : ""
            }`}
          >
            {isAr
              ? "ناس من كل المجالات بقت بتنتج أسرع وأحسن — كل واحد والمجال بتاعه"
              : "Creators from every niche are producing faster and better content."}
          </p>
        </RevealItem>

        {/* Grid of testimonials */}
        <div className="mt-10 grid gap-4 sm:mt-14 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((item, index) => (
            <TestimonialCard key={item.name} item={item} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}