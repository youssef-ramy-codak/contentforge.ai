"use client";

import * as React from "react";
import { toast } from "sonner";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Google Fonts icon font loader — Material Symbols Rounded (glyph: "star").
 * Rendered once from the root layout; React hoists the stylesheet into <head>.
 * display=block hides the raw ligature text while the font loads.
 */
export function MaterialSymbolsLoader() {
  return (
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
    />
  );
}

function Star({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "ms-icon text-[1.25rem] leading-none",
        filled ? "ms-filled text-amber-500" : "text-muted-foreground",
      )}
    >
      star
    </span>
  );
}

/**
 * Favorite toggle for one conversation.
 * - Optimistic: flips the star instantly, calls POST /api/favorites (add) or
 *   DELETE /api/favorites (remove), and rolls back + toasts on failure.
 * - The server is the source of truth; `initialFavorited` syncs local state
 *   whenever the parent refetches (e.g. after a history detail loads).
 */
export function FavoriteButton({
  conversationId,
  initialFavorited = false,
  withLabel = false,
  variant = "ghost",
  onRemoved,
}: {
  conversationId: string;
  initialFavorited?: boolean;
  /** Show a text label next to the star (used on the history detail page). */
  withLabel?: boolean;
  variant?: "ghost" | "outline";
  /** Called after a successful removal (favorites list uses it to drop the row). */
  onRemoved?: () => void;
}) {
  const { locale } = useI18n();
  const [favorited, setFavorited] = React.useState(initialFavorited);
  const [pending, setPending] = React.useState(false);
  // Note: `initialFavorited` is read on mount only. Callers pass
  // key={conversationId} (or rely on list refetch) so a change of target
  // conversation remounts the button with fresh state instead of syncing
  // state from props inside an effect.

  async function toggle() {
    if (pending) return;
    const next = !favorited;
    setFavorited(next); // optimistic update
    setPending(true);
    try {
      const res = await fetch("/api/favorites", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!next) onRemoved?.();
      toast.success(
        next
          ? locale === "ar"
            ? "تمت الإضافة إلى المفضلة"
            : "Added to favorites"
          : locale === "ar"
            ? "تمت الإزالة من المفضلة"
            : "Removed from favorites",
      );
    } catch {
      setFavorited(!next); // rollback on failure
      toast.error(
        locale === "ar"
          ? "تعذّر تحديث المفضلة، حاول مرة أخرى"
          : "Could not update favorite, try again",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={withLabel ? "sm" : "icon"}
      className={cn(
        withLabel ? "h-9 rounded-xl" : "h-8 w-8 rounded-full",
        favorited && "text-amber-600 dark:text-amber-400",
      )}
      aria-pressed={favorited}
      aria-label={
        favorited
          ? locale === "ar"
            ? "إزالة من المفضلة"
            : "Remove from favorites"
          : locale === "ar"
            ? "إضافة إلى المفضلة"
            : "Add to favorites"
      }
      title={
        favorited
          ? locale === "ar"
            ? "إزالة من المفضلة"
            : "Remove from favorites"
          : locale === "ar"
            ? "إضافة إلى المفضلة"
            : "Add to favorites"
      }
      disabled={pending}
      onClick={() => void toggle()}
    >
      <Star filled={favorited} />
      {withLabel ? (
        <span>
          {favorited
            ? locale === "ar"
              ? "محفوظة"
              : "Favorited"
            : locale === "ar"
              ? "إضافة للمفضلة"
              : "Favorite"}
        </span>
      ) : null}
    </Button>
  );
}
