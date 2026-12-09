/**
 * Timezone helpers for accurate scheduling across Asia/Karachi (PKT, UTC+5) and user timezones.
 * Converts local wall-clock date/time strings ("YYYY-MM-DDTHH:mm") in a given IANA timezone into UTC Date.
 */

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Computes the UTC offset in minutes for an instant in a given IANA timezone.
 * Positive means ahead of UTC (e.g., Asia/Karachi = +300).
 */
export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = dtf.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const hour = map.hour === "24" ? "00" : map.hour;
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(hour),
    Number(map.minute),
    Number(map.second)
  );
  return Math.round((asUtc - date.getTime()) / 60000);
}

/**
 * Converts a local wall-clock string ("2026-12-05T20:30" or "2026-12-05 20:30")
 * interpreted in `timeZone` (e.g. "Asia/Karachi") to an exact UTC Date object.
 */
export function zonedWallTimeToUtc(localDateTimeStr: string, timeZone: string): Date {
  const trimmed = localDateTimeStr.trim();
  // If an explicit Z or offset is already present, parse directly
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid ISO datetime: ${localDateTimeStr}`);
    }
    return parsed;
  }

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) {
    throw new Error(`Expected YYYY-MM-DDTHH:mm format, got: ${localDateTimeStr}`);
  }

  const [, y, m, d, hh, mm, ss = "00"] = match;
  const wallUtcGuess = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    Number(ss)
  );

  // Two-pass offset adjustment handles DST transitions cleanly
  const offset1 = getTimeZoneOffsetMinutes(new Date(wallUtcGuess), timeZone);
  const utcCandidate = wallUtcGuess - offset1 * 60000;
  const offset2 = getTimeZoneOffsetMinutes(new Date(utcCandidate), timeZone);
  return new Date(wallUtcGuess - offset2 * 60000);
}

export function formatInTimeZone(date: Date | string, timeZone: string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-PK", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(d);
}
