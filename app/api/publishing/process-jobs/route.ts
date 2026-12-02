import { handlePublishRun } from "@/lib/publish/http";

// Kept at the existing URL because the Supabase pg_cron schedule calls it.
// Each invocation claims and performs exactly one resumable publishing step.
export const maxDuration = 60;

export async function POST(request: Request) {
  return handlePublishRun(request);
}

export async function GET(request: Request) {
  return handlePublishRun(request);
}
