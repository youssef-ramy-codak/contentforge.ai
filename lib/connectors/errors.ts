export type PublishingErrorCode =
  | "TOKEN_EXPIRED"
  | "NO_REFRESH_TOKEN"
  | "RATE_LIMIT"
  | "MEDIA_INVALID"
  | "MEDIA_TOO_LARGE"
  | "NETWORK"
  | "PERMISSION"
  | "NOT_CONFIGURED"
  | "PLATFORM";

export class PublishingError extends Error {
  readonly code: PublishingErrorCode;
  /** When true, the job should be rescheduled instead of failing permanently. */
  readonly retryable: boolean;

  constructor(code: PublishingErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "PublishingError";
    this.code = code;
    this.retryable = retryable;
  }
}

export function isPublishingError(err: unknown): err is PublishingError {
  return err instanceof PublishingError;
}

/** Normalize any thrown error into a PublishingError with a code + retry flag. */
export function classifyPublishingError(err: unknown): PublishingError {
  if (isPublishingError(err)) return err;

  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (
      msg.includes("fetch failed") ||
      msg.includes("network") ||
      msg.includes("econnreset") ||
      msg.includes("econnrefused") ||
      msg.includes("enotfound") ||
      msg.includes("eai_again") ||
      msg.includes("etimedout") ||
      msg.includes("socket") ||
      msg.includes("timeout") ||
      /http 5\d\d/.test(msg)
    ) {
      return new PublishingError("NETWORK", err.message, true);
    }
    if (
      msg.includes("rate limit") ||
      msg.includes("too many requests") ||
      msg.includes("rate_limit") ||
      msg.includes("http 429")
    ) {
      return new PublishingError("RATE_LIMIT", err.message, true);
    }
    if (
      msg.includes("token") &&
      (msg.includes("expired") ||
        msg.includes("invalid") ||
        msg.includes("revoked") ||
        msg.includes("unauthorized"))
    ) {
      return new PublishingError("TOKEN_EXPIRED", err.message, false);
    }
    if (
      msg.includes("permission") ||
      msg.includes("not authorized") ||
      msg.includes("access denied") ||
      msg.includes("forbidden")
    ) {
      return new PublishingError("PERMISSION", err.message, false);
    }
    return new PublishingError("PLATFORM", err.message, false);
  }

  return new PublishingError("PLATFORM", "Unknown publishing error", false);
}

/** Map a raw HTTP response (status + JSON body) to a PublishingError. */
export function fromApiError(status: number, body: unknown): PublishingError {
  const b = body as {
    error?: string | { code?: number | string; message?: string; error_user_msg?: string };
    // LinkedIn's REST API returns a flat shape instead of Meta's nested `error`.
    message?: string;
    serviceErrorCode?: number;
    // Standard OAuth 2.0 error responses (Google, TikTok, LinkedIn token endpoints).
    error_description?: string;
  };
  const nested = typeof b?.error === "object" && b.error !== null ? b.error : undefined;
  const oauthError = typeof b?.error === "string" ? b.error : undefined;

  // A revoked/expired refresh token or a rotated client can never succeed on
  // retry; the user has to reconnect the account.
  if (oauthError === "invalid_grant" || oauthError === "invalid_client" || oauthError === "unauthorized_client") {
    return new PublishingError(
      "TOKEN_EXPIRED",
      b.error_description ? `token ${oauthError}: ${b.error_description}` : `token ${oauthError}`,
      false
    );
  }

  const message =
    nested?.error_user_msg ?? nested?.message ?? b?.message ?? b?.error_description ?? oauthError ?? `HTTP ${status}`;
  const code = nested?.code ?? b?.serviceErrorCode;

  // Meta Graph API rate-limit codes
  if (status === 429 || code === 4 || code === 17 || code === 32 || code === 613) {
    return new PublishingError("RATE_LIMIT", message, true);
  }
  if (status === 408 || status >= 500) {
    return new PublishingError("NETWORK", message, true);
  }
  // Token problems (incl. Meta error 190 "Invalid OAuth access token")
  if (status === 401 || code === 190 || code === 200) {
    return new PublishingError("TOKEN_EXPIRED", message, false);
  }
  if (status === 403 || code === 10) {
    return new PublishingError("PERMISSION", message, false);
  }
  if (status === 413) {
    return new PublishingError("MEDIA_TOO_LARGE", message, false);
  }
  if (status === 426) {
    return new PublishingError(
      "NOT_CONFIGURED",
      "The API version this server uses has been retired by the platform. Update the connector's API version.",
      false
    );
  }
  return new PublishingError("PLATFORM", message, false);
}

/** Human-friendly, user-facing message (stored in error_message, shown in UI). */
export function toUserMessage(platform: string, err: unknown): string {
  const classified = classifyPublishingError(err);
  const p = platform ? platform.charAt(0).toUpperCase() + platform.slice(1) : "The platform";

  switch (classified.code) {
    case "TOKEN_EXPIRED":
      return `${p} connection has expired. Please reconnect your account.`;
    case "NO_REFRESH_TOKEN":
      return `${p} connection cannot be refreshed. Please reconnect your account.`;
    case "RATE_LIMIT":
      return `${p} is rate-limiting requests right now. We will retry automatically.`;
    case "MEDIA_INVALID":
      return `The media file is not supported by ${p}.`;
    case "MEDIA_TOO_LARGE":
      return `The media file exceeds ${p}'s size limits.`;
    case "NETWORK":
      return `Network error while contacting ${p}. We will retry automatically.`;
    case "PERMISSION":
      return `${p} denied permission. Please reconnect with the required permissions.`;
    case "NOT_CONFIGURED":
      return `Publishing to ${p} is not configured on the server yet.`;
    default:
      return classified.message || `Publishing to ${p} failed. Please try again.`;
  }
}
