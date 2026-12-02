import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ensureConnectorsRegistered, getAllPlatformNames, getConnector } from "@/lib/connectors";
import { InstagramConnector } from "@/lib/connectors/instagram";
import { TikTokConnector } from "@/lib/connectors/tiktok";
import { YouTubeConnector } from "@/lib/connectors/youtube";
import { LinkedInConnector } from "@/lib/connectors/linkedin";
import { FacebookConnector } from "@/lib/connectors/facebook";
import { ThreadsConnector } from "@/lib/connectors/threads";
import { signOAuthState, verifyOAuthState } from "@/lib/connectors/oauth-state";
import {
  classifyPublishingError,
  fromApiError,
  PublishingError,
  toUserMessage,
} from "@/lib/connectors/errors";
import type { MediaInput } from "@/lib/connectors/types";

const mp4: MediaInput = { mimeType: "video/mp4", fileName: "a.mp4", fileSize: 10 * 1024 * 1024 };
const bigMp4: MediaInput = { mimeType: "video/mp4", fileName: "big.mp4", fileSize: 2 * 1024 * 1024 * 1024 };
const jpg: MediaInput = { mimeType: "image/jpeg", fileName: "a.jpg", fileSize: 2 * 1024 * 1024 };
const bigJpg: MediaInput = { mimeType: "image/jpeg", fileName: "big.jpg", fileSize: 20 * 1024 * 1024 };
const txt: MediaInput = { mimeType: "text/plain", fileName: "a.txt", fileSize: 100 };

describe("connector registry", () => {
  it("registers all six platform connectors", () => {
    ensureConnectorsRegistered();
    expect(getAllPlatformNames().sort()).toEqual([
      "facebook",
      "instagram",
      "linkedin",
      "threads",
      "tiktok",
      "youtube",
    ]);
    expect(getConnector("instagram")).toBeInstanceOf(InstagramConnector);
    expect(getConnector("facebook")).toBeInstanceOf(FacebookConnector);
    expect(getConnector("tiktok")).toBeInstanceOf(TikTokConnector);
    expect(getConnector("youtube")).toBeInstanceOf(YouTubeConnector);
    expect(getConnector("linkedin")).toBeInstanceOf(LinkedInConnector);
    expect(getConnector("threads")).toBeInstanceOf(ThreadsConnector);
  });
});

describe("validateMedia per platform", () => {
  const cases: Array<[string, (m: MediaInput[]) => { valid: boolean; errors: string[] }]> = [
    ["instagram", (m) => new InstagramConnector().validateMedia(m)],
    ["facebook", (m) => new FacebookConnector().validateMedia(m)],
    ["threads", (m) => new ThreadsConnector().validateMedia(m)],
    ["tiktok", (m) => new TikTokConnector().validateMedia(m)],
    ["youtube", (m) => new YouTubeConnector().validateMedia(m)],
    ["linkedin", (m) => new LinkedInConnector().validateMedia(m)],
  ];

  it.each(cases)("%s accepts valid media", (_name, validate) => {
    expect(validate([mp4]).valid).toBe(true);
  });

  it.each(cases)("%s rejects unsupported file types", (_name, validate) => {
    const r = validate([txt]);
    expect(r.valid).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it("youtube/tiktok reject images", () => {
    expect(new YouTubeConnector().validateMedia([jpg]).valid).toBe(false);
    expect(new TikTokConnector().validateMedia([jpg]).valid).toBe(false);
  });

  it("linkedin accepts videos up to 200MB and rejects larger ones", () => {
    expect(new LinkedInConnector().validateMedia([mp4]).valid).toBe(true);
    expect(new LinkedInConnector().validateMedia([bigMp4]).valid).toBe(false);
  });

  it("instagram rejects oversized video", () => {
    expect(new InstagramConnector().validateMedia([bigMp4]).valid).toBe(false);
  });

  it("facebook rejects oversized image", () => {
    expect(new FacebookConnector().validateMedia([bigJpg]).valid).toBe(false);
  });
});

describe("Threads connector (mocked Graph API)", () => {
  beforeEach(() => {
    process.env.THREADS_CLIENT_ID = "threads-id";
    process.env.THREADS_CLIENT_SECRET = "threads-secret";
    process.env.NEXT_PUBLIC_APP_URL = "https://contentforge.example";
  });
  afterEach(() => {
    delete process.env.THREADS_CLIENT_ID;
    delete process.env.THREADS_CLIENT_SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("requests publish permissions and uses the Threads OAuth callback", () => {
    const url = new URL(new ThreadsConnector().getAuthUrl("csrf-state"));
    expect(url.origin + url.pathname).toBe("https://threads.com/oauth/authorize");
    expect(url.searchParams.get("scope")).toBe("threads_basic,threads_content_publish,threads_manage_replies");
    expect(url.searchParams.get("redirect_uri")).toBe("https://contentforge.example/api/publishing/callback/threads");
  });

  it("creates and publishes one text item after the processing delay", async () => {
    vi.useFakeTimers();
    const calls: Array<{ url: string; body: string }> = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), body: String(init?.body ?? "") });
      if (String(input).endsWith("/threads")) return new Response(JSON.stringify({ id: "container-1" }), { status: 200 });
      if (String(input).endsWith("/threads_publish")) return new Response(JSON.stringify({ id: "post-1" }), { status: 200 });
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const pending = new ThreadsConnector().publish({
      accessToken: "access-token",
      accountId: "threads-user-1",
      caption: "Hello Threads",
      media: [],
    });
    await vi.advanceTimersByTimeAsync(30_000);
    const result = await pending;

    expect(result.platformPostId).toBe("post-1");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.body).toContain("media_type=TEXT");
    expect(calls[1]?.body).toContain("creation_id=container-1");
  });

  it("marks a successful comment response without an ID as uncertain", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await expect(new ThreadsConnector().comment({
      accessToken: "access-token", accountId: "threads-user-1", externalPostId: "post-1", text: "Reply",
    })).rejects.toMatchObject({ code: "NETWORK", retryable: true });
  });
});

describe("signed OAuth state (CSRF)", () => {
  beforeEach(() => {
    process.env.OAUTH_STATE_SECRET = "test-secret-123";
  });
  afterEach(() => {
    delete process.env.OAUTH_STATE_SECRET;
  });

  it("signs and verifies a valid state", () => {
    const state = signOAuthState({ platform: "instagram", userId: "u1", ts: Date.now() });
    const payload = verifyOAuthState(state, "instagram");
    expect(payload?.userId).toBe("u1");
  });

  it("rejects state for a different platform", () => {
    const state = signOAuthState({ platform: "instagram", userId: "u1", ts: Date.now() });
    expect(verifyOAuthState(state, "facebook")).toBeNull();
  });

  it("rejects tampered payloads", () => {
    const state = signOAuthState({ platform: "instagram", userId: "u1", ts: Date.now() });
    const [body, sig] = state.split(".");
    const tampered = Buffer.from(
      JSON.stringify({ platform: "instagram", userId: "attacker", ts: Date.now() })
    ).toString("base64url");
    expect(verifyOAuthState(`${tampered}.${sig}`, "instagram")).toBeNull();
  });

  it("rejects expired states (>10 min)", () => {
    const state = signOAuthState({
      platform: "instagram",
      userId: "u1",
      ts: Date.now() - 11 * 60 * 1000,
    });
    expect(verifyOAuthState(state, "instagram")).toBeNull();
  });
});

describe("error classification", () => {
  it("classifies Meta rate-limit codes as retryable", () => {
    const err = fromApiError(400, { error: { code: 4, message: "Application request limit reached" } });
    expect(err).toBeInstanceOf(PublishingError);
    expect(err.code).toBe("RATE_LIMIT");
    expect(err.retryable).toBe(true);
  });

  it("classifies 429 as retryable rate limit", () => {
    const err = classifyPublishingError(new Error("too many requests"));
    expect(err.code).toBe("RATE_LIMIT");
    expect(err.retryable).toBe(true);
  });

  it("classifies expired token errors as non-retryable", () => {
    const err = classifyPublishingError(new Error("The access token has expired"));
    expect(err.code).toBe("TOKEN_EXPIRED");
    expect(err.retryable).toBe(false);
  });

  it("classifies network failures as retryable", () => {
    const err = classifyPublishingError(new Error("fetch failed"));
    expect(err.code).toBe("NETWORK");
    expect(err.retryable).toBe(true);
  });

  it("produces user-friendly messages", () => {
    const err = new PublishingError("RATE_LIMIT", "x");
    expect(toUserMessage("instagram", err)).toContain("rate-limiting");
  });
});

describe("Instagram connector publish flow (mocked Graph API)", () => {
  beforeEach(() => {
    process.env.INSTAGRAM_CLIENT_ID = "ig-id";
    process.env.INSTAGRAM_CLIENT_SECRET = "ig-secret";
  });
  afterEach(() => {
    delete process.env.INSTAGRAM_CLIENT_ID;
    delete process.env.INSTAGRAM_CLIENT_SECRET;
    vi.unstubAllGlobals();
  });

  it("creates container, waits FINISHED, publishes, returns post URL", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      calls.push(url.split("?")[0]!);

      // NOTE: /media_publish must be matched BEFORE /media
      if (url.includes("/media_publish")) {
        return new Response(JSON.stringify({ id: "17895625300000001" }), { status: 200 });
      }
      if (url.includes("/media")) {
        return new Response(JSON.stringify({ id: "creation-1" }), { status: 200 });
      }
      if (url.includes("status_code")) {
        return new Response(JSON.stringify({ status_code: "FINISHED" }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const connector = new InstagramConnector();
    const result = await connector.publish({
      accessToken: "token",
      caption: "Hello",
      accountId: "ig-user-1",
      media: [
        { url: "https://cdn.example.com/pic.jpg", mimeType: "image/jpeg", fileName: "pic.jpg", fileSize: 1000 },
      ],
    });

    expect(result.platformPostId).toBe("17895625300000001");
    expect(result.platformPostUrl).toContain("instagram.com/p/");
    expect(calls.some((c) => c.endsWith("/media"))).toBe(true);
    expect(calls.some((c) => c.endsWith("/media_publish"))).toBe(true);
  });

  it("throws a friendly error when the container fails", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/media") && !url.includes("status_code")) {
        return new Response(JSON.stringify({ error: { message: "Invalid media" } }), { status: 400 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const connector = new InstagramConnector();
    await expect(
      connector.publish({
        accessToken: "token",
        caption: "x",
        accountId: "ig-user-1",
        media: [
          { url: "https://cdn.example.com/pic.jpg", mimeType: "image/jpeg", fileName: "pic.jpg", fileSize: 1000 },
        ],
      })
    ).rejects.toThrow();
  });
});
