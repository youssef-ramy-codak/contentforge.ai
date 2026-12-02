import { registerConnector } from "./registry";
import { InstagramConnector } from "./instagram";
import { FacebookConnector } from "./facebook";
import { TikTokConnector } from "./tiktok";
import { YouTubeConnector } from "./youtube";
import { LinkedInConnector } from "./linkedin";
import { ThreadsConnector } from "./threads";

let registered = false;

/**
 * Registers all platform connectors. Safe to call multiple times
 * (module-level guard), and required before getConnector() is used.
 */
export function ensureConnectorsRegistered(): void {
  if (registered) return;
  registered = true;
  registerConnector(new InstagramConnector());
  registerConnector(new ThreadsConnector());
  registerConnector(new FacebookConnector());
  registerConnector(new TikTokConnector());
  registerConnector(new YouTubeConnector());
  registerConnector(new LinkedInConnector());
}

export {
  InstagramConnector,
  ThreadsConnector,
  FacebookConnector,
  TikTokConnector,
  YouTubeConnector,
  LinkedInConnector,
};
export * from "./registry";
export * from "./types";
export * from "./errors";
