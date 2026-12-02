import { describe, expect, it } from "vitest";
import { classifyPublishingError, fromApiError } from "../lib/connectors/errors";

describe("fromApiError", () => {
  it("treats a revoked refresh token (invalid_grant) as an expired connection", () => {
    const err = fromApiError(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
    expect(err.code).toBe("TOKEN_EXPIRED");
    expect(err.retryable).toBe(false);
    expect(err.message).toContain("invalid_grant");
  });

  it("treats a rotated OAuth client (invalid_client) as an expired connection", () => {
    expect(fromApiError(401, { error: "invalid_client" }).code).toBe("TOKEN_EXPIRED");
  });

  it("surfaces the OAuth error text instead of a bare HTTP status", () => {
    const err = fromApiError(400, { error: "redirect_uri_mismatch", error_description: "Bad redirect." });
    expect(err.message).toBe("Bad redirect.");
  });

  it("still reads Meta's nested error shape", () => {
    const err = fromApiError(400, { error: { code: 190, message: "Invalid OAuth access token" } });
    expect(err.code).toBe("TOKEN_EXPIRED");
    expect(err.message).toBe("Invalid OAuth access token");
  });

  it("retries rate limits and server errors", () => {
    expect(fromApiError(429, {}).retryable).toBe(true);
    expect(fromApiError(503, {}).retryable).toBe(true);
  });

  it("falls back to the HTTP status when the body has no message", () => {
    expect(fromApiError(400, {}).message).toBe("HTTP 400");
  });
});

describe("classifyPublishingError", () => {
  it("keeps an already-classified error unchanged", () => {
    const err = fromApiError(400, { error: "invalid_grant" });
    expect(classifyPublishingError(err)).toBe(err);
  });
});
