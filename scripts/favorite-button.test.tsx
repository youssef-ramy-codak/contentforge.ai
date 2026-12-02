/**
 * Real component tests for FavoriteButton (components/app/favorite-button.tsx).
 * Only external boundaries are mocked: fetch (the API) and sonner (toasts).
 * Verifies: POST vs DELETE method selection, optimistic UI flip before the
 * request resolves, rollback + error toast on failure, and the Google-Fonts
 * Material Symbols markup (star glyph, not an emoji character).
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fetchMock = vi.hoisted(() => vi.fn());
vi.stubGlobal("fetch", fetchMock);

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/shared/i18n-provider", () => ({
  useI18n: () => ({ locale: "ar", dir: "rtl", t: {}, setLocale: vi.fn() }),
}));

import { toast } from "sonner";
import { FavoriteButton } from "@/components/app/favorite-button";

const CONV_ID = "33333333-3333-4333-8333-333333333333";

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.clearAllMocks();
});

describe("FavoriteButton (real component)", () => {
  it("not favorited -> click fires POST /api/favorites with the conversation id", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    render(<FavoriteButton conversationId={CONV_ID} />);
    const btn = screen.getByRole("button", { name: /إضافة إلى المفضلة/ });
    expect(btn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(btn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/favorites");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ conversationId: CONV_ID });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("تمت الإضافة إلى المفضلة");
    });
    // Final state: pressed + filled star
    expect(screen.getByRole("button", { name: /إزالة من المفضلة/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("optimistic update: the star flips BEFORE the API responds", async () => {
    let resolveFetch!: (v: Response) => void;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );

    render(<FavoriteButton conversationId={CONV_ID} />);
    const btn = screen.getByRole("button", { name: /إضافة إلى المفضلة/ });

    fireEvent.click(btn);
    // Synchronous assertion right after the click — request still pending.
    expect(screen.getByRole("button", { name: /إزالة من المفضلة/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    // The request is still hanging -> no toast yet.
    expect(toast.success).not.toHaveBeenCalled();

    resolveFetch(new Response(null, { status: 200 }));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("تمت الإضافة إلى المفضلة");
    });
  });

  it("favorited -> click fires DELETE with the same id", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    render(<FavoriteButton conversationId={CONV_ID} initialFavorited />);
    const btn = screen.getByRole("button", { name: /إزالة من المفضلة/ });

    fireEvent.click(btn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/favorites");
    expect(init.method).toBe("DELETE");
    expect(JSON.parse(init.body)).toEqual({ conversationId: CONV_ID });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("تمت الإزالة من المفضلة");
    });
    expect(screen.getByRole("button", { name: /إضافة إلى المفضلة/ }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("rollback: API failure restores the original state and shows an error toast", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));

    render(<FavoriteButton conversationId={CONV_ID} initialFavorited={false} />);
    const btn = screen.getByRole("button", { name: /إضافة إلى المفضلة/ });

    fireEvent.click(btn);
    // Optimistically on...
    expect(screen.getByRole("button", { name: /إزالة من المفضلة/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("تعذّر تحديث المفضلة، حاول مرة أخرى");
    });
    // ...rolled back to off after the failure.
    expect(screen.getByRole("button", { name: /إضافة إلى المفضلة/ }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("renders the Material Symbols star glyph (font ligature, not an emoji)", () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    render(<FavoriteButton conversationId={CONV_ID} />);
    const glyph = document.querySelector(".ms-icon");
    expect(glyph).not.toBeNull();
    // The ligature text "star" maps to the star glyph via the icon font:
    expect(glyph!.textContent).toBe("star");
    // And it is NOT an emoji codepoint:
    expect(glyph!.textContent!).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2B50}\u{2600}-\u{27BF}]/u);
  });
});
