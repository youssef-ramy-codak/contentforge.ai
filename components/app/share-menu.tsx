"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";

interface ShareMenuProps {
  content: string;
  className?: string;
}

export function ShareMenu({ content, className }: ShareMenuProps) {
  const { locale } = useI18n();
  const ar = locale === "ar";

  const copyToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        try {
          document.execCommand("copy");
          return true;
        } finally {
          textArea.remove();
        }
      }
    } catch {
      return false;
    }
  };

  const handleShareClick = async (platform: string) => {
    if (!content) return;

    if (platform === "native") {
      if (navigator.share) {
        try {
          await navigator.share({
            text: content,
          });
          return;
        } catch (err) {
          // If user cancels, do nothing. If fails, fallback to dropdown (handled by hiding native option initially or handling error)
        }
      }
      return;
    }

    const text = encodeURIComponent(content);
    let url = "";

    switch (platform) {
      case "whatsapp":
        url = `https://wa.me/?text=${text}`;
        break;
      case "telegram":
        url = `https://t.me/share/url?url=&text=${text}`;
        break;
      case "x":
        url = `https://twitter.com/intent/tweet?text=${text}`;
        break;
      case "facebook":
        // Facebook does not accept pre-filled text. Copy to clipboard and open FB.
        await copyToClipboard(content);
        toast.info(ar ? "تم نسخ النص — الصقه في المنشور" : "Text copied — paste it into the post");
        url = "https://www.facebook.com/";
        break;
      case "linkedin":
        // LinkedIn does not accept pre-filled text. Copy to clipboard and open LinkedIn.
        await copyToClipboard(content);
        toast.info(ar ? "تم نسخ النص — الصقه في المنشور" : "Text copied — paste it into the post");
        url = "https://www.linkedin.com/feed/";
        break;
      default:
        break;
    }

    if (url) {
      // Use setTimeout to ensure copy command completes before opening new tab, especially on Safari
      setTimeout(() => {
        window.open(url, "_blank", "noopener,noreferrer");
      }, 100);
    }
  };

  const hasNativeShare = typeof navigator !== "undefined" && !!navigator.share;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={cn("rounded-lg transition-colors duration-200", className)}
          onClick={(e) => {
            // On mobile devices where native share is well supported, trigger it directly.
            // On desktop, open dropdown.
            if (hasNativeShare && window.matchMedia("(max-width: 768px)").matches) {
              e.preventDefault();
              handleShareClick("native");
            }
          }}
        >
          <Share2 className="h-3.5 w-3.5 mr-1.5 rtl:ml-1.5 rtl:mr-0" />
          {ar ? "مشاركة" : "Share"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={ar ? "start" : "end"} className="w-48">
        {hasNativeShare && (
          <DropdownMenuItem onClick={() => handleShareClick("native")} className="md:hidden">
            <span>{ar ? "مشاركة عبر النظام..." : "Share via..."}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => handleShareClick("whatsapp")}>
          <span>WhatsApp</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleShareClick("telegram")}>
          <span>Telegram</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleShareClick("x")}>
          <span>X (Twitter)</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleShareClick("facebook")}>
          <span>Facebook</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleShareClick("linkedin")}>
          <span>LinkedIn</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
