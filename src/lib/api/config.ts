import { ApiConfigError } from "./errors";

/**
 * Base URL of the auth backend, taken from `BACKEND_URL`.
 *
 * The OpenAPI document declares a placeholder server (`https://auth`), so the real host has to
 * come from the environment. There is deliberately no fallback: a missing value fails loudly
 * instead of silently sending credentialed requests to a relative path.
 */
export function backendBaseUrl(): string {
  const configured = process.env.BACKEND_URL?.trim();

  if (!configured) {
    throw new ApiConfigError(
      "BACKEND_URL is not set. Configure it with the base URL of the auth backend.",
    );
  }

  return configured.replace(/\/+$/, "");
}

/** Full URL for an API path such as `/auth/login`. */
export function apiUrl(path: string, query?: Record<string, unknown>): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${backendBaseUrl()}${normalizedPath}`);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    url.searchParams.set(key, String(value));
  }

  return url.toString();
}
