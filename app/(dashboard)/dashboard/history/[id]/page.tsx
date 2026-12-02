"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/app/favorite-button";

type Detail = {
  conversation: {
    id: string;
    tool_type: string;
    title: string | null;
    output_language: string;
    provider_used: string | null;
    model_used: string | null;
    tool_settings: Record<string, unknown>;
    is_favorite: boolean;
  };
  messages: Array<{ id: string; role: string; content: string }>;
};

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HistoryDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = React.useState<Detail | null>(null);
  const [planId, setPlanId] = React.useState<string>("free");

  React.useEffect(() => {
    void (async () => {
      const [detailRes, historyRes] = await Promise.all([
        fetch(`/api/history/${params.id}`),
        fetch("/api/history"),
      ]);
      if (detailRes.ok) setData((await detailRes.json()) as Detail);
      if (historyRes.ok) {
        const h = (await historyRes.json()) as { planId?: string };
        setPlanId(h.planId ?? "free");
      }
    })();
  }, [params.id]);

  if (!data) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const assistant = [...data.messages].reverse().find((m) => m.role === "assistant");
  const isPro = planId === "pro" || planId === "agency";
  const title = data.conversation.title ?? "Untitled";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">
            {title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.conversation.tool_type} · {data.conversation.output_language} ·{" "}
            {data.conversation.provider_used}/{data.conversation.model_used}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/history">Back</Link>
          </Button>

          <FavoriteButton
            conversationId={data.conversation.id}
            initialFavorited={data.conversation.is_favorite}
            withLabel
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(assistant?.content ?? "");
              toast.success("Copied");
            }}
          >
            Copy
          </Button>

          {/* Markdown Export — Pro/Agency only */}
          {isPro ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const md = `# ${title}\n\n${assistant?.content ?? ""}`;
                downloadMarkdown(title.slice(0, 60).replace(/\s+/g, "-"), md);
              }}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Markdown
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              title="Upgrade to Pro to export as Markdown"
            >
              <Link href="/dashboard/billing">
                <Lock className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Export</span>
              </Link>
            </Button>
          )}

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={async () => {
              await fetch(`/api/history/${params.id}`, { method: "DELETE" });
              router.push("/dashboard/history");
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Saved settings (read-only)
        </h2>
        <pre className="overflow-auto text-xs text-muted-foreground">
          {JSON.stringify(data.conversation.tool_settings, null, 2)}
        </pre>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
          {assistant?.content ?? "No assistant message"}
        </pre>
      </div>
    </div>
  );
}
