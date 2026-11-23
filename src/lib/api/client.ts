import { headers } from "next/headers";
import {
  clearSession,
  getSession,
  needsRefresh,
  type Session,
  saveSession,
  sessionFromAuthResponse,
} from "@/lib/auth/session";
import { apiUrl } from "./config";
import { ApiError } from "./errors";
import type { AuthResponse } from "./types";

/**
 * Typed fetch layer for the auth backend.
 *
 * Server-only: it reads the session cookies and the incoming request headers, so it must never be
 * imported from a client component.
 *
 * Authenticated calls carry the access token of the current session. When the token is missing or
 * about to expire, or the backend answers 401, the session is refreshed exactly once and the
 * original request is replayed. A failed refresh clears the session and surfaces the 401.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface ApiRequestOptions {
  method?: HttpMethod;
  /** Serialized as JSON. Omitted for body-less requests. */
  body?: unknown;
  /** Appended as query string; `undefined` and `null` values are skipped. */
  query?: Record<string, unknown>;
  /** Send the session access token. Defaults to `true`. */
  authenticated?: boolean;
  /** Allow one transparent refresh before giving up. Defaults to `true`. */
  allowRefresh?: boolean;
  /**
   * Allow the refresh to persist the rotated session cookies. Defaults to `true`.
   *
   * Must be `false` when the call runs during a render: Next refuses cookie writes there, so a
   * rotation would leave the browser holding an already invalidated refresh token.
   */
  mayRotateSession?: boolean;
  /** Abort the request after this many milliseconds. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

/** Options every authenticated read accepts. */
export interface SessionOptions {
  /**
   * Allow the call to persist a rotated session. Defaults to `true`.
   *
   * A caller that runs during a render must pass `false`: Next refuses cookie writes there, so a
   * rotation would leave the browser holding an already invalidated refresh token.
   */
  mayRotateSession?: boolean;
  /**
   * Abort the request after this many milliseconds.
   *
   * A caller that runs during a render must pass one: a backend that accepts the connection and
   * never answers would otherwise keep the render pending forever.
   */
  timeoutMs?: number;
}

/** Performs one API call and decodes its JSON body into `T`. */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const authenticated = options.authenticated ?? true;
  const mayRotate = options.mayRotateSession !== false;
  const session = authenticated ? await getSession() : null;

  if (authenticated && !session) {
    throw new ApiError("No active session.", 401, null);
  }

  const usableSession = await usableSessionFor(session, options, mayRotate);

  if (authenticated && !usableSession) {
    throw new ApiError("The session could not be refreshed.", 401, null);
  }

  const response = await send(path, options, usableSession);

  if (
    response.status === 401 &&
    authenticated &&
    options.allowRefresh !== false &&
    usableSession
  ) {
    if (!mayRotate) {
      return decode<T>(response);
    }

    const refreshed = await refreshSession(usableSession);

    if (refreshed) {
      return decode<T>(await send(path, options, refreshed));
    }
  }

  return decode<T>(response);
}

/**
 * The session a request may use.
 *
 * A token that is missing or about to expire is rotated first, but only when the rotated session
 * can be persisted; otherwise the call fails as unauthenticated instead of invalidating the
 * refresh token the browser still holds.
 */
async function usableSessionFor(
  session: Session | null,
  options: ApiRequestOptions,
  mayRotate: boolean,
): Promise<Session | null> {
  if (!session || options.allowRefresh === false || !needsRefresh(session)) {
    return session;
  }

  if (!mayRotate) {
    throw new ApiError(
      "The access token expired and cannot be refreshed outside a server action.",
      401,
      null,
    );
  }

  return refreshSession(session);
}

async function send(
  path: string,
  options: ApiRequestOptions,
  session: Session | null,
): Promise<Response> {
  const requestHeaders = new Headers({ Accept: "application/json" });

  if (options.body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (session?.accessToken) {
    requestHeaders.set("Authorization", `Bearer ${session.accessToken}`);
  }

  return fetch(apiUrl(path, options.query), {
    method: options.method ?? "GET",
    headers: requestHeaders,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
    signal: requestSignal(options),
  });
}

/**
 * The signal a request is bound to.
 *
 * `timeoutMs` bounds a request that would otherwise wait forever on a backend that accepts the
 * connection and never answers; an explicit signal is kept and both apply.
 */
function requestSignal(options: ApiRequestOptions): AbortSignal | undefined {
  const timeout = options.timeoutMs;

  if (timeout === undefined) return options.signal;

  const deadline = AbortSignal.timeout(timeout);

  return options.signal
    ? AbortSignal.any([options.signal, deadline])
    : deadline;
}

/**
 * Exchanges the refresh token for a new session.
 *
 * Returns the rotated session, or `null` when the backend rejected it, in which case the stored
 * session is discarded.
 */
async function refreshSession(session: Session): Promise<Session | null> {
  const response = await fetch(apiUrl("/auth/refresh"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      token: session.accessToken,
      refreshToken: session.refreshToken,
      userAgent: (await incomingHeader("user-agent")) ?? "unknown",
      ipAddress: await incomingClientIp(),
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    await clearSession();
    return null;
  }

  const rotated = sessionFromAuthResponse(
    (await response.json()) as AuthResponse,
  );

  await saveSession(rotated);

  return rotated;
}

async function decode<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  const raw = await response.text();
  const payload = raw ? parseBody(raw) : undefined;

  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload, response),
      response.status,
      payload,
    );
  }

  return payload as T;
}

function parseBody(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function errorMessage(payload: unknown, response: Response): string {
  if (typeof payload === "string" && payload.trim()) return payload;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["message", "error", "detail", "title"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }

  return `The auth backend answered ${response.status} ${response.statusText}`.trim();
}

async function incomingHeader(name: string): Promise<string | null> {
  try {
    const requestHeaders = await headers();
    return requestHeaders.get(name);
  } catch {
    // Outside a request scope (build time, scripts): the header is simply unavailable.
    return null;
  }
}

async function incomingClientIp(): Promise<string> {
  const forwardedFor = await incomingHeader("x-forwarded-for");
  if (forwardedFor) {
    const [first] = forwardedFor.split(",");
    if (first?.trim()) return first.trim();
  }

  return (await incomingHeader("x-real-ip")) ?? "unknown";
}
