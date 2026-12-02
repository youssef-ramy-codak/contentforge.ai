import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  last4,
  maskSecret,
} from "../lib/security/encryption";

describe("BYOK encryption", () => {
  it("round-trips a secret", () => {
    process.env.ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const secret = "sk-proj-contentforge-test-key-123456";
    const enc = encryptSecret(secret);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc)).toBe(secret);
  });

  it("masks secrets for UI", () => {
    expect(last4("sk-abcdefgh")).toBe("efgh");
    expect(maskSecret("sk-abcdefgh")).toBe("••••••••efgh");
  });
});
