import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadUnlessKnownPublished } from "@/lib/publish/idempotency";
import { isLegalTransition } from "@/lib/publish/state";
import { cairoLocalTimeToUtc } from "@/lib/publish/time";
import { YouTubePublisher } from "@/lib/publish/platforms/youtube";

afterEach(() => vi.unstubAllGlobals());

describe("duplicate prevention", () => {
  it.each([
    ["published", null],
    ["commenting", "video-1"],
    ["unknown", null],
    ["needs_reauth", null],
    ["uploading", "video-1"],
  ] as const)("never uploads a %s target with post id %s", async (status, externalPostId) => {
    const upload = vi.fn().mockResolvedValue("uploaded");
    await expect(uploadUnlessKnownPublished({ status, externalPostId }, upload)).resolves.toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it("allows a first upload for a queued target without an external ID", async () => {
    const upload = vi.fn().mockResolvedValue("uploaded");
    await expect(uploadUnlessKnownPublished({ status: "queued", externalPostId: null }, upload)).resolves.toBe("uploaded");
    expect(upload).toHaveBeenCalledOnce();
  });

  it("permits only the intended manual recovery transitions", () => {
    expect(isLegalTransition("unknown", "queued")).toBe(true);
    expect(isLegalTransition("unknown", "published")).toBe(true);
    expect(isLegalTransition("done", "queued")).toBe(false);
    expect(isLegalTransition("published", "queued")).toBe(false);
  });
});

describe("YouTube resumable publisher", () => {
  it("creates a session, checks its accepted range, uploads one chunk, then posts one top-level comment", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const calls: Array<{ url: string; method: string; headers: Headers }> = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      calls.push({ url, method, headers });
      if (url === "https://media.example/video.mp4" && method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-length": "4", "content-type": "video/mp4" } });
      }
      if (url === "https://media.example/video.mp4" && method === "GET") {
        expect(headers.get("range")).toBe("bytes=0-3");
        return new Response(bytes, { status: 206 });
      }
      if (url === "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status") {
        return new Response(null, { status: 200, headers: { location: "https://upload.example/session/one" } });
      }
      if (url === "https://upload.example/session/one" && headers.get("content-range") === "bytes */4") {
        return new Response(null, { status: 308 });
      }
      if (url === "https://upload.example/session/one" && method === "PUT") {
        expect(headers.get("content-range")).toBe("bytes 0-3/4");
        return new Response(JSON.stringify({ id: "video123" }), { status: 201, headers: { "content-type": "application/json" } });
      }
      if (url === "https://www.googleapis.com/youtube/v3/commentThreads?part=snippet") {
        return new Response(JSON.stringify({ snippet: { topLevelComment: { id: "comment123" } } }), { status: 200, headers: { "content-type": "application/json" } });
      }
      throw new Error(`Unexpected mocked request ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const publisher = new YouTubePublisher();
    const ctx = { accessToken: "test-token", mediaUrl: "https://media.example/video.mp4", caption: "A caption https://codak.agency", privacy: "private" as const };
    const started = await publisher.publish(ctx, null);
    expect(started.kind).toBe("progress");
    if (started.kind !== "progress") throw new Error("Expected resumable session checkpoint");

    const uploaded = await publisher.publish(ctx, started.progress);
    expect(uploaded).toEqual({ kind: "published", externalPostId: "video123", externalPostUrl: "https://www.youtube.com/watch?v=video123" });
    const comment = await publisher.comment({ accessToken: "test-token", externalPostId: "video123", text: "https://codak.agency" });
    expect(comment.externalCommentId).toBe("comment123");
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "POST", "PUT", "GET", "PUT", "POST"]);
    const uploadMetadata = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { snippet: { description: string } };
    expect(uploadMetadata.snippet.description).not.toContain("codak.agency");
  });

  it("treats a lost comment response as uncertain instead of retryable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("socket closed")));
    const publisher = new YouTubePublisher();
    await expect(publisher.comment({ accessToken: "token", externalPostId: "video123", text: "https://codak.agency" }))
      .rejects.toMatchObject({ code: "YOUTUBE_COMMENT_UNKNOWN" });
  });
});

describe("Cairo wall-clock scheduling", () => {
  it("converts a Cairo time and rejects invalid input", () => {
    const date = cairoLocalTimeToUtc("2026-12-03T21:00");
    expect(date?.toISOString()).toBe("2026-12-03T19:00:00.000Z");
    expect(cairoLocalTimeToUtc("not-a-date")).toBeNull();
  });
});
