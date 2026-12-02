"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/shared/i18n-provider";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  content: string;
  className?: string;
}

export function CopyButton({ content, className }: CopyButtonProps) {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    if (!content) return;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
      } else {
        // Fallback for non-secure contexts
        const textArea = document.createElement("textarea");
        textArea.value = content;
        // Move outside of screen to make it invisible
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        try {
          document.execCommand("copy");
        } catch (err) {
          toast.error(ar ? "فشل النسخ تلقائياً، يرجى النسخ يدوياً" : "Auto-copy failed, please copy manually");
          return;
        } finally {
          textArea.remove();
        }
      }

      setCopied(true);
      toast.success(ar ? "تم النسخ بنجاح" : "Copied successfully");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error(ar ? "فشل النسخ تلقائياً، يرجى النسخ يدوياً" : "Auto-copy failed, please copy manually");
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant={copied ? "secondary" : "outline"}
      className={cn("rounded-lg transition-colors duration-200", copied && "bg-green-500/10 text-green-600 hover:bg-green-500/20 border-green-500/20", className)}
      onClick={handleCopy}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 mr-1.5 rtl:ml-1.5 rtl:mr-0" />
          {ar ? "تم النسخ ✓" : "Copied ✓"}
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 mr-1.5 rtl:ml-1.5 rtl:mr-0" />
          {ar ? "نسخ" : "Copy"}
        </>
      )}
    </Button>
  );
}
