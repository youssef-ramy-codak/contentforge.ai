import type { PlatformConnector, PlatformName } from "./types";

const registry = new Map<PlatformName, PlatformConnector>();

export function registerConnector(connector: PlatformConnector): void {
  registry.set(connector.platform, connector);
}

export function getConnector(platform: PlatformName): PlatformConnector {
  const c = registry.get(platform);
  if (!c) throw new Error("No connector registered for platform: " + platform);
  return c;
}

export function getAllConnectors(): PlatformConnector[] {
  return Array.from(registry.values());
}

export function getAllPlatformNames(): PlatformName[] {
  return Array.from(registry.keys());
}
