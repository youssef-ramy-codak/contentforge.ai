const ZONE = "Africa/Cairo";

function partsAt(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** Converts a Cairo wall time to UTC without assuming a fixed UTC offset. */
export function cairoLocalTimeToUtc(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const desired = match.slice(1).map(Number);
  const [year, month, day, hour, minute] = desired;
  const desiredAsUtc = Date.UTC(year!, month! - 1, day!, hour!, minute!, 0);
  let candidate = new Date(desiredAsUtc);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = partsAt(candidate);
    const actualAsUtc = Date.UTC(
      Number(actual.year), Number(actual.month) - 1, Number(actual.day),
      Number(actual.hour), Number(actual.minute), Number(actual.second),
    );
    const adjustment = desiredAsUtc - actualAsUtc;
    if (adjustment === 0) return candidate;
    candidate = new Date(candidate.getTime() + adjustment);
  }
  // Daylight-saving transitions can make some local wall times nonexistent.
  return null;
}

export function formatCairoSchedule(date: string | null, locale: string) {
  if (!date) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    timeZone: ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}
