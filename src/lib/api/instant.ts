/**
 * Reading of the `Instant` values the backend sends.
 *
 * The spec declares `Instant` as an object with no properties, so the wire shape is not in the
 * contract at all. A Java `Instant` reaches the browser either as ISO-8601 text or as an object of
 * epoch fields, and a reader that assumes one of them silently counts zero. Both are accepted here
 * and normalised to epoch milliseconds, so every consumer reads the same number.
 */

/** Epoch milliseconds of an `Instant`, or `null` when the value is not one. */
/** The band timezone. Kept in this leaf module so a client component and the server reads share one value. */
export const BAND_TIME_ZONE = "Europe/Madrid";

export function instantMillis(value: unknown): number | null {
  if (typeof value === "string") {
    const text = value.trim();

    if (!text) return null;

    const parsed = Date.parse(text);

    return Number.isNaN(parsed) ? null : parsed;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? epochMillis(value, 0) : null;
  }
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const seconds = firstNumber(record, ["epochSecond", "seconds"]);

  if (seconds !== null) {
    const nanos = firstNumber(record, ["nano", "nanos"]) ?? 0;

    return epochMillis(seconds, nanos);
  }

  return firstNumber(record, ["epochMilli", "epochMillis", "millis"]);
}

/** ISO-8601 text of an `Instant`, or `null` when the value is not one. */
export function instantIso(value: unknown): string | null {
  const millis = instantMillis(value);

  return millis === null ? null : new Date(millis).toISOString();
}

/**
 * Milliseconds for a numeric epoch.
 *
 * A value already in milliseconds is around 1e12, one in seconds around 1e9, so the magnitude tells
 * them apart without a second source of truth.
 */
function epochMillis(secondsOrMillis: number, nanos: number): number {
  if (!Number.isFinite(secondsOrMillis)) return 0;

  const inMillis = Math.abs(secondsOrMillis) >= 1e12;

  return inMillis
    ? secondsOrMillis
    : Math.trunc(secondsOrMillis) * 1000 + Math.trunc(nanos / 1e6);
}

function firstNumber(
  record: Record<string, unknown>,
  keys: readonly string[],
): number | null {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "number" && Number.isFinite(value)) return value;
  }

  return null;
}
