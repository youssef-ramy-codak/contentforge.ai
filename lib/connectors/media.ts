import type { MediaInput } from "./types";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".avif": "image/avif",
  ".tiff": "image/tiff",
  ".tif": "image/tiff",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".wmv": "video/x-ms-wmv",
  ".flv": "video/x-flv",
  ".3gp": "video/3gpp",
  ".m4v": "video/x-m4v",
};

export function guessMimeType(url: string): string {
  try {
    const ext = new URL(url).pathname.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase();
    if (ext && MIME_BY_EXT[ext]) return MIME_BY_EXT[ext]!;
  } catch {
    /* fall through */
  }
  return "application/octet-stream";
}

export function guessFileName(url: string): string {
  try {
    const name = new URL(url).pathname.split("/").pop();
    if (name) return name;
  } catch {
    /* fall through */
  }
  return "media";
}

/** Download media bytes from a URL (used by connectors that need raw bytes). */
export async function fetchMediaBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download media: HTTP ${res.status}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Build a MediaInput from a stored URL without downloading the file.
 * Connectors that need raw bytes (LinkedIn, YouTube, TikTok) already
 * fall back to fetching from media.url when media.buffer is absent.
 * Facebook and Instagram pass the URL directly to the platform API
 * and never touch the buffer, so downloading here was pure waste.
 */
export async function mediaInputFromUrl(url: string): Promise<MediaInput> {
  let fileSize = 0;
  try {
    const head = await fetch(url, { method: "HEAD" });
    const cl = head.headers.get("content-length");
    if (cl) fileSize = parseInt(cl, 10) || 0;
  } catch {
    // If HEAD fails, proceed without size — validation will still catch
    // unsupported types, and the platform API will reject oversized files.
  }
  return {
    url,
    mimeType: guessMimeType(url),
    fileName: guessFileName(url),
    fileSize,
  };
}

/**
 * Buffer is a Uint8Array<ArrayBufferLike>, which newer TS/undici typings
 * reject as a fetch BodyInit. Cast through an explicit helper so callers
 * keep a clean type surface.
 */
export function toBodyInit(buffer: Buffer): BodyInit {
  return buffer as unknown as BodyInit;
}
