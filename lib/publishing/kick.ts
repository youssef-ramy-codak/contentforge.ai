import { after } from "next/server";

/** Starts the publishing worker for specific jobs after the response is sent. */
export function kickImmediateJobs(request: Request, jobIds: string[]) {
  after(async () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!appUrl) {
      console.error("[publishing] NEXT_PUBLIC_APP_URL is not configured; immediate jobs remain queued");
      return;
    }

    try {
      const headers = new Headers({ "Content-Type": "application/json" });
      const cronSecret = process.env.CRON_SECRET;
      if (cronSecret) {
        headers.set("Authorization", `Bearer ${cronSecret}`);
      } else {
        const cookie = request.headers.get("cookie");
        if (!cookie) {
          console.error("[publishing] no CRON_SECRET or session cookie is available to start immediate jobs");
          return;
        }
        headers.set("cookie", cookie);
      }

      const workerUrl = new URL("/api/publish/run", appUrl);
      const responses = await Promise.all(jobIds.map((jobId) => fetch(workerUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ jobId }),
        cache: "no-store",
      })));
      const failed = responses.filter((response) => !response.ok);
      if (failed.length) console.error("[publishing] immediate worker returned an error", failed.map((response) => response.status));
    } catch (error) {
      console.error("[publishing] could not start immediate jobs", error);
    }
  });
}
