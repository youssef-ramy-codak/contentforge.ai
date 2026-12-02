"use client";

import * as React from "react";
import Link from "next/link";
import { useI18n } from "@/components/shared/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ConversationRow = {
  id: string;
  tool_type: string;
  title: string | null;
  output_language: string;
  provider_used: string | null;
  updated_at: string;
  is_favorite: boolean;
};

export default function HistoryPage() {
  const { t } = useI18n();
  const [rows, setRows] = React.useState<ConversationRow[]>([]);
  const [q, setQ] = React.useState("");
  const [tool, setTool] = React.useState("all");

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/history");
      if (!res.ok) return;
      const json = (await res.json()) as { conversations: ConversationRow[] };
      setRows(json.conversations);
    })();
  }, []);

  const filtered = rows.filter((r) => {
    if (tool !== "all" && r.tool_type !== tool) return false;
    if (!q.trim()) return true;
    return (r.title ?? "").toLowerCase().includes(q.toLowerCase());
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">{t.common.history}</h1>
      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-xs"
          placeholder={t.common.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="h-10 rounded-md border border-input bg-card px-3 text-sm"
          value={tool}
          onChange={(e) => setTool(e.target.value)}
        >
          <option value="all">All tools</option>
          <option value="social_post">Social Post</option>
          <option value="short_video_script">Short Video</option>
          <option value="long_video_script">Long Video</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No conversations yet.</p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((row) => (
            <li key={row.id}>
              <Link
                href={`/dashboard/history/${row.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 transition hover:border-primary/40"
              >
                <div>
                  <p className="font-medium">{row.title ?? "Untitled"}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.tool_type} · {row.output_language} ·{" "}
                    {row.provider_used ?? "—"}
                  </p>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <span>Open</span>
                </Button>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
