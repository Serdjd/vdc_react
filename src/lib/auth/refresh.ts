import { defaultLanguage, languages } from "@/lib/i18n/locales";

/**
 * Route that rotates the session and persists the rotated cookies on its own response.
 *
 * A server component cannot write cookies, so a page whose access token is stale redirects here
 * instead of degrading to an empty dashboard.
 */
export const SESSION_REFRESH_PATH = "/api/auth/refresh";

/** URL of the refresh route, coming back to `next` once the session is usable again. */
export function sessionRefreshPath(next: string): string {
  return `${SESSION_REFRESH_PATH}?next=${encodeURIComponent(next)}`;
}

/**
 * The `next` parameter reduced to a local path.
 *
 * Anything that could leave the site (an absolute URL, a protocol-relative `//host` or a
 * backslash a client may normalise into one) falls back to the root: the refresh route redirects,
 * so an unfiltered value would be an open redirect.
 */
export function localPath(value: string | null): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  return isPlainPath(value) ? value : "/";
}

/** Control characters and backslashes are not part of a path this app serves. */
function isPlainPath(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;

    if (code < 0x20 || code === 0x7f || character === "\\") return false;
  }

  return true;
}

/** Login screen of the locale a local path belongs to. */
export function loginPathFor(next: string): string {
  const [locale] = next.split("/").filter(Boolean);
  const language =
    languages.find((candidate) => candidate === locale) ?? defaultLanguage;

  return `/${language}/login`;
}

/**
 * Origin the browser dialled, rebuilt from the request headers.
 *
 * `request.nextUrl.origin` reports the address the server bound to, which in a container is
 * `0.0.0.0`; a redirect built on it leaves the site. The `Host` header carries the address the
 * browser used, `X-Forwarded-Host` carries it when a proxy rewrote it, and `X-Forwarded-Proto`
 * carries the scheme when a proxy terminated TLS.
 */
export function originFromHeaders(headers: Headers, fallback: string): string {
  const host = firstValue(
    headers.get("x-forwarded-host") ?? headers.get("host"),
  );

  if (!host) return fallback;

  const scheme =
    firstValue(headers.get("x-forwarded-proto")) ??
    new URL(fallback).protocol.replace(":", "");

  return `${scheme}://${host}`;
}

/** First non-empty entry of a header a proxy may send as a comma-separated list. */
function firstValue(value: string | null): string | undefined {
  return (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .find(Boolean);
}
