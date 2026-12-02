import { handlePublishRun } from "@/lib/publish/http";

export const maxDuration = 60;

export async function POST(request: Request) {
  return handlePublishRun(request);
}

export async function GET(request: Request) {
  return handlePublishRun(request);
}
