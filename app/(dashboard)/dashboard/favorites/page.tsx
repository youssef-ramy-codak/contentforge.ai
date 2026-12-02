"use client";

import * as React from "react";
import Link from "next/link";
import { useI18n } from "@/components/shared/i18n-provider";
import { FavoriteButton } from "@/components/app/favorite-button";

type Fav = {
  id: string;
  conversation_id: string;
  conversations: {
    id: string;
    title: string | null;
    tool_type: string;
    output_language: string;
  } | null;
};

export default function FavoritesPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = React.useState<Fav[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/favorites", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { favorites: Fav[] };
      setRows(json.favorites ?? []);
    } catch {
      // keep current list on network failure
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t.common.favorites}</h1>

      {loading ? (
        <p className="text-sm text-muted-foreground">
          {locale === "ar" ? "جاري التحميل…" : "Loading…"}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "لا توجد مفضلات بعد. اضغط على النجمة بجانب أي نتيجة توليد لإضافتها هنا."
            : "No favorites yet. Tap the star next to any generation to save it here."}
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 transition hover:border-primary/40"
            >
              <Link
                href={`/dashboard/history/${f.conversation_id}`}
                className="min-w-0 flex-1"
              >
                <p className="truncate font-medium">
                  {f.conversations?.title ?? "Untitled"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {f.conversations?.tool_type} ·{" "}
                  {f.conversations?.output_language}
                </p>
              </Link>
              <FavoriteButton
                conversationId={f.conversation_id}
                initialFavorited
                onRemoved={() => void load()}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
