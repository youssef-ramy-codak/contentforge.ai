"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Heart,
  MessageCircle,
  Music2,
  Play,
  Send,
  Share2,
  ThumbsUp,
  MoreHorizontal,
  Repeat2,
} from "lucide-react";
import { ThreadsIcon } from "@/components/icons/threads";

export type PreviewData = {
  caption: string;
  title?: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | "carousel" | "text_only";
  accountName: string;
  accountAvatar: string | null;
  locale: "en" | "ar";
};

const DEFAULT_AVATAR =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' rx='48' fill='%23cbd5e1'/><text x='48' y='58' font-size='40' text-anchor='middle' fill='%23475569' font-family='sans-serif'>👤</text></svg>`
  );

function Avatar({ src, className }: { src: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src ?? DEFAULT_AVATAR} alt="" className={cn("object-cover", className)} />;
}

function Media({
  data,
  className,
}: {
  data: PreviewData;
  className?: string;
}) {
  if (!data.mediaUrl) {
    return (
      <div className={cn("flex items-center justify-center bg-muted", className)}>
        <span className="text-[0.65rem] text-muted-foreground">
          {data.mediaType === "video" ? "🎬" : data.mediaType === "carousel" ? "🖼️" : "📝"}
        </span>
      </div>
    );
  }
  if (data.mediaType === "video") {
     
    return <video src={data.mediaUrl} muted playsInline className={cn("w-full object-cover", className)} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={data.mediaUrl} alt="" className={cn("w-full object-cover", className)} />;
}

function clampCaption(text: string, max: number) {
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + "…more";
}

/* ------------------------------- Instagram ------------------------------- */
export function InstagramPreview({ data }: { data: PreviewData }) {
  return (
    <div className="mx-auto w-[220px] overflow-hidden rounded-[1.8rem] border-[6px] border-foreground/80 bg-background shadow-xl">
      <div className="relative bg-background">
        <div className="flex items-center gap-2 px-2.5 py-2">
          <Avatar src={data.accountAvatar} className="h-6 w-6 rounded-full border border-border" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.6rem] font-semibold leading-tight">
              {data.accountName || "your.username"}
            </p>
            <p className="text-[0.5rem] text-muted-foreground leading-tight">Original audio</p>
          </div>
          <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <div className="aspect-[4/5] w-full overflow-hidden bg-muted">
          <Media data={data} className="h-full w-full" />
        </div>
        <div className="space-y-1.5 px-2.5 py-2">
          <div className="flex items-center gap-2">
            <Heart className="h-3.5 w-3.5" />
            <MessageCircle className="h-3.5 w-3.5" />
            <Send className="h-3.5 w-3.5" />
            <span className="ml-auto text-[0.5rem] font-medium text-muted-foreground">♥ 128</span>
          </div>
          <p className="text-[0.55rem] font-semibold leading-tight">
            {data.accountName || "your.username"}
            <span className="ml-1 font-normal text-foreground/85">
              {clampCaption(data.caption || "Add a caption…", 72)}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Facebook ------------------------------- */
export function FacebookPreview({ data }: { data: PreviewData }) {
  return (
    <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl border border-border bg-card shadow-md">
      <div className="flex items-center gap-2.5 px-3.5 py-3">
        <Avatar src={data.accountAvatar} className="h-8 w-8 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{data.accountName || "Your Page"}</p>
          <p className="text-[0.6rem] text-muted-foreground">Just now · 🌐</p>
        </div>
        <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="aspect-[16/10] w-full bg-muted">
        <Media data={data} className="h-full w-full" />
      </div>
      <p className="px-3.5 py-2.5 text-[0.65rem] leading-relaxed text-foreground/85">
        {clampCaption(data.caption || "Write something…", 130)}
      </p>
      <div className="border-t border-border/60 px-3.5 py-2 text-[0.6rem] font-medium text-muted-foreground">
        👍 24 · 💬 6 · 🔁 2
      </div>
      <div className="grid grid-cols-3 border-t border-border/60 text-[0.6rem] font-semibold text-muted-foreground">
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <ThumbsUp className="h-3 w-3" /> Like
        </span>
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <MessageCircle className="h-3 w-3" /> Comment
        </span>
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <Share2 className="h-3 w-3" /> Share
        </span>
      </div>
    </div>
  );
}

/* --------------------------------- TikTok -------------------------------- */
export function TikTokPreview({ data }: { data: PreviewData }) {
  return (
    <div className="relative mx-auto aspect-[9/16] w-[150px] overflow-hidden rounded-2xl bg-black shadow-xl">
      <div className="absolute inset-0">
        {data.mediaUrl ? (
          data.mediaType === "video" ? (
             
            <video src={data.mediaUrl} muted playsInline className="h-full w-full object-cover opacity-90" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.mediaUrl} alt="" className="h-full w-full object-cover opacity-90" />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-zinc-800 to-black">
            <Play className="h-8 w-8 text-white/70" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
      </div>

      {/* Right action rail */}
      <div className="absolute bottom-16 right-2 flex flex-col items-center gap-3 text-white">
        <Avatar src={data.accountAvatar} className="h-7 w-7 rounded-full ring-2 ring-white/80" />
        <div className="flex flex-col items-center gap-0.5">
          <Heart className="h-5 w-5 drop-shadow" />
          <span className="text-[0.5rem] font-semibold">12.4K</span>
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <MessageCircle className="h-5 w-5 drop-shadow" />
          <span className="text-[0.5rem] font-semibold">342</span>
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <Share2 className="h-5 w-5 drop-shadow" />
          <span className="text-[0.5rem] font-semibold">1.1K</span>
        </div>
      </div>

      {/* Bottom caption */}
      <div className="absolute bottom-3 left-2.5 right-2 space-y-1">
        <p className="text-[0.55rem] font-semibold text-white">@your.username</p>
        <p className="line-clamp-3 text-[0.5rem] leading-snug text-white/90">
          {clampCaption(data.caption || "Add a caption…", 90)}
        </p>
        <div className="flex items-center gap-1 text-[0.5rem] text-white/80">
          <Music2 className="h-3 w-3" /> original sound - creator
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- YouTube -------------------------------- */
export function YouTubePreview({ data }: { data: PreviewData }) {
  const title = data.title?.trim() || data.caption.split(/\r?\n/, 1)[0]?.slice(0, 100) || "Your video title…";
  return (
    <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl bg-card shadow-md">
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        <Media data={data} className="h-full w-full" />
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1 py-0.5 text-[0.5rem] font-semibold text-white">
          12:34
        </span>
      </div>
      <div className="flex gap-2.5 p-3">
        <Avatar src={data.accountAvatar} className="h-7 w-7 rounded-full" />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[0.65rem] font-semibold leading-snug">
            {title}
          </p>
          <p className="mt-1 text-[0.55rem] text-muted-foreground">
            {data.accountName || "Your Channel"}
          </p>
          <p className="text-[0.55rem] text-muted-foreground">12K views · 2 days ago</p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Threads -------------------------------- */
export function ThreadsPreview({ data }: { data: PreviewData }) {
  return (
    <div className="mx-auto w-full max-w-[280px] overflow-hidden rounded-2xl border border-border bg-card shadow-md">
      <div className="flex items-center gap-2.5 px-3.5 pt-3.5">
        <Avatar src={data.accountAvatar} className="h-9 w-9 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{data.accountName || "your.username"}</p>
          <p className="text-[0.6rem] text-muted-foreground">{data.locale === "ar" ? "الآن" : "now"}</p>
        </div>
        <ThreadsIcon aria-hidden="true" className="h-4 w-4 text-foreground" />
      </div>
      <p dir={data.locale === "ar" ? "rtl" : "ltr"} className="whitespace-pre-wrap px-3.5 py-3 text-xs leading-relaxed text-foreground/90">
        {clampCaption(data.caption || (data.locale === "ar" ? "اكتب منشورك…" : "Write a post…"), 500)}
      </p>
      {data.mediaUrl && (
        <div className="mx-3.5 mb-3 aspect-[4/3] overflow-hidden rounded-xl bg-muted">
          <Media data={data} className="h-full w-full" />
        </div>
      )}
      <div className="flex items-center gap-4 border-t border-border/60 px-3.5 py-2.5 text-muted-foreground">
        <Heart aria-label={data.locale === "ar" ? "إعجاب" : "Like"} className="h-4 w-4" />
        <MessageCircle aria-label={data.locale === "ar" ? "رد" : "Reply"} className="h-4 w-4" />
        <Repeat2 aria-label={data.locale === "ar" ? "إعادة نشر" : "Repost"} className="h-4 w-4" />
        <Send aria-label={data.locale === "ar" ? "مشاركة" : "Share"} className="h-4 w-4" />
      </div>
    </div>
  );
}

/* -------------------------------- LinkedIn ------------------------------- */
export function LinkedInPreview({ data }: { data: PreviewData }) {
  return (
    <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl border border-border bg-card shadow-md">
      <div className="flex items-center gap-2.5 px-3.5 pt-3.5">
        <Avatar src={data.accountAvatar} className="h-9 w-9 rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{data.accountName || "Your Name"}</p>
          <p className="truncate text-[0.6rem] text-muted-foreground">Creator · ContentForge</p>
        </div>
      </div>
      <p className="px-3.5 py-2.5 text-[0.65rem] leading-relaxed text-foreground/90">
        {clampCaption(data.caption || "Share an update…", 160)}
      </p>
      {data.mediaUrl && (
        <div className="aspect-[16/9] w-full border-y border-border/60 bg-muted">
          <Media data={data} className="h-full w-full" />
        </div>
      )}
      <div className="px-3.5 py-2 text-[0.6rem] font-medium text-muted-foreground">
        👍 18 · 💬 3 · 🔁 1
      </div>
      <div className="grid grid-cols-3 border-t border-border/60 text-[0.6rem] font-semibold text-muted-foreground">
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <ThumbsUp className="h-3 w-3" /> Like
        </span>
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <MessageCircle className="h-3 w-3" /> Comment
        </span>
        <span className="flex items-center justify-center gap-1 py-2 hover:bg-muted/50">
          <Repeat2 className="h-3 w-3" /> Repost
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ Dispatcher ------------------------------- */
export function PlatformPreview({
  platform,
  data,
}: {
  platform: string;
  data: PreviewData;
}) {
  switch (platform) {
    case "instagram":
      return <InstagramPreview data={data} />;
    case "facebook":
      return <FacebookPreview data={data} />;
    case "tiktok":
      return <TikTokPreview data={data} />;
    case "youtube":
      return <YouTubePreview data={data} />;
    case "threads":
      return <ThreadsPreview data={data} />;
    case "linkedin":
      return <LinkedInPreview data={data} />;
    default:
      return null;
  }
}
