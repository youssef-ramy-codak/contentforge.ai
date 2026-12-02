/**
 * Tests for lib/supabase/middleware.ts (updateSession).
 *
 * Guards the 504 MIDDLEWARE_INVOCATION_TIMEOUT fix:
 *  - a hung supabase.auth.getUser() promise must NOT hang the middleware —
 *    it is raced against a 4s timeout and treated as logged-out;
 *  - a rejecting getUser() must be caught, not crash the request;
 *  - routing decisions (protected redirect, auth-route redirect, pass-through)
 *    keep working in every mode.
 *
 * Both `next/server` and `@supabase/ssr` are mocked so no real network or
 * Next runtime is needed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

type NextResponseLike = {
  kind: "next" | "redirect";
  url?: string;
  cookies: { set: ReturnType<typeof vi.fn> };
};

vi.mock("next/server", () => {
  return {
    NextResponse: {
      next: (): NextResponseLike => ({
        kind: "next",
        cookies: { set: vi.fn() },
      }),
      redirect: (url: URL | string): NextResponseLike => ({
        kind: "redirect",
        url: typeof url === "string" ? url : url.toString(),
        cookies: { set: vi.fn() },
      }),
    },
  };
});

const getUserMock = vi.hoisted(() => vi.fn());

vi.mock("@supabase/ssr", () => {
  return {
    createServerClient: vi.fn(() => ({
      auth: { getUser: getUserMock },
    })),
  };
});

// ---------------------------------------------------------------------------
// Request stub (only the surface updateSession touches)
// ---------------------------------------------------------------------------

function makeRequest(path: string, search = ""): NextRequest {
  const buildUrl = () => {
    const searchParams = new URLSearchParams(search);
    const urlLike = {
      pathname: path,
      search,
      searchParams,
      clone() {
        return buildUrl();
      },
      // Must reflect the instance's CURRENT pathname (the middleware mutates
      // the clone's pathname before calling NextResponse.redirect(url)).
      toString() {
        const qs = this.searchParams.toString();
        return `https://example.test${this.pathname}${qs ? `?${qs}` : ""}`;
      },
    };
    return urlLike;
  };
  return {
    cookies: {
      getAll: () => [] as { name: string; value: string }[],
      set: vi.fn(),
    },
    nextUrl: buildUrl(),
  } as unknown as NextRequest;
}

const VALID_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

/** updateSession's real return type is NextResponse; at runtime the mock
 *  module swaps in our simple shape. Read it back through `unknown`. */
function asShape(res: unknown): NextResponseLike {
  return res as NextResponseLike;
}

describe("updateSession (middleware)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", VALID_ENV.NEXT_PUBLIC_SUPABASE_URL);
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      VALID_ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
    getUserMock.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("treats a hung getUser() as logged out and redirects a protected route to /login instead of hanging", async () => {
    // Never resolves — the pre-fix behaviour would hang here forever.
    getUserMock.mockReturnValue(new Promise(() => {}));

    const pending = updateSession(makeRequest("/dashboard"));
    // Attach an assertion that runs when the race wins (fake timers).
    const assertion = pending.then((res) => {
      expect(res).toMatchObject({ kind: "redirect" });
      expect(asShape(res).url).toContain("/login");
      expect(asShape(res).url).toContain("next=%2Fdashboard");
    });

    await vi.advanceTimersByTimeAsync(4000);
    await assertion;
    expect(getUserMock).toHaveBeenCalledOnce();
  });

  it("resolves within the 4s budget (resilience against 504 MIDDLEWARE_INVOCATION_TIMEOUT)", async () => {
    getUserMock.mockReturnValue(new Promise(() => {}));
    const startedAt = Date.now();
    const pending = updateSession(makeRequest("/dashboard"));
    await vi.advanceTimersByTimeAsync(4000);
    await pending;
    // With fake timers the 4s wait is virtual; the wall-clock measure proves
    // the test itself didn't hang. The budget guarantee is covered by the
    // timeout-path test above (resolves exactly when the timer fires).
    expect(Date.now() - startedAt).toBeLessThan(4500);
  });

  it("catches a rejecting getUser() and redirects a protected route to /login", async () => {
    getUserMock.mockRejectedValue(new Error("fetch failed"));
    const res = await updateSession(makeRequest("/dashboard/settings"));
    expect(res).toMatchObject({ kind: "redirect" });
    expect(asShape(res).url).toContain("/login");
  });

  it("passes auth-route requests through when getUser() fails (no crash, no redirect)", async () => {
    getUserMock.mockRejectedValue(new Error("network down"));
    const res = await updateSession(makeRequest("/login"));
    expect(res).toMatchObject({ kind: "next" });
  });

  it("returns the plain response without calling auth when env vars are missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    const res = await updateSession(makeRequest("/dashboard"));
    expect(res).toMatchObject({ kind: "next" });
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("redirects authenticated users away from /login to /dashboard", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const res = await updateSession(makeRequest("/login"));
    expect(res).toMatchObject({ kind: "redirect" });
    expect(asShape(res).url).toContain("/dashboard");
  });

  it("lets authenticated users through to protected routes", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "u1" } },
      error: null,
    });
    const res = await updateSession(makeRequest("/dashboard"));
    expect(res).toMatchObject({ kind: "next" });
  });

  it("redirects unauthenticated users from protected routes to /login with a next param", async () => {
    getUserMock.mockResolvedValue({
      data: { user: null },
      error: null,
    });
    const res = await updateSession(makeRequest("/tools/social-post"));
    expect(res).toMatchObject({ kind: "redirect" });
    expect(asShape(res).url).toContain("/login");
    expect(asShape(res).url).toContain("next=%2Ftools%2Fsocial-post");
  });
});
