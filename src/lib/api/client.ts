import { exchangeSession } from "@/lib/auth/rotation";
import {
  clearSession,
  getSession,
  hasUnknownExpiry,
  needsRefresh,
  type Session,
  saveSession,
} from "@/lib/auth/session";
import { apiUrl } from "./config";
import {
  ApiError,
  EXPLANATION_FIELDS,
  isAuthenticationFailure,
} from "./errors";

/**
 * Typed fetch layer for the auth backend.
 *
 * Server-only: it reads the session cookies and the incoming request headers, so it must never be
 * imported from a client component.
 *
 * Authenticated calls carry the access token of the current session. When the token is missing, or
 * about to expire, or the backend rejects it as unauthenticated, the session is refreshed exactly
 * once and the original request is replayed. A refresh the backend **refuses** clears the session and
 * surfaces the rejection; one that could not run leaves the session in place, because an outage says
 * nothing about the refresh token. This backend reports an expired JWT as `403`, so that answer
 * counts as unauthenticated too (see `isAuthenticationFailure`).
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

  const answer = await receive(await send(path, options, usableSession));

  if (
    authenticated &&
    usableSession &&
    options.allowRefresh !== false &&
    isAuthenticationFailure(answer.status, answer.payload)
  ) {
    // A render cannot persist a rotated session, so it surfaces the backend answer as it came
    // instead of invalidating the refresh token the browser still holds.
    if (!mayRotate) return unwrap<T>(answer);

    const refreshed = await refreshSession(usableSession);

    if (refreshed) {
      return unwrap<T>(await receive(await send(path, options, refreshed)));
    }
  }

  return unwrap<T>(answer);
}

/**
 * The session a request may use.
 *
 * A token that is missing or about to expire is rotated first, but only when the rotated session
 * can be persisted; otherwise the call fails as unauthenticated instead of invalidating the
 * refresh token the browser still holds. A token whose expiry was never recorded is rotated when
 * that is possible, because its validity cannot be proven; when it is not, the request travels
 * as-is and the backend answer decides.
 */
async function usableSessionFor(
  session: Session | null,
  options: ApiRequestOptions,
  mayRotate: boolean,
): Promise<Session | null> {
  if (!session || options.allowRefresh === false) return session;

  const expired = needsRefresh(session);

  if (!expired && !hasUnknownExpiry(session)) return session;

  if (!mayRotate) {
    if (!expired) return session;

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
 * Exchanges the refresh token for a new session and persists it.
 *
 * Returns the rotated session, or `null` when there is none. The stored session is discarded only
 * when the backend refused the pair; an exchange that could not run keeps it.
 */
async function refreshSession(session: Session): Promise<Session | null> {
  const outcome = await exchangeSession(session);

  if (outcome.status === "rotated") {
    await saveSession(outcome.session);
    return outcome.session;
  }

  // A backend that could not answer says nothing about the session, so it stays: discarding the
  // cookies there logged the user out for an outage.
  if (outcome.status === "rejected") await clearSession();
  else console.error("[auth] the session could not be rotated", outcome.detail);

  return null;
}

/** A backend answer whose body was read once, so it can be inspected and then decoded. */
interface Answer {
  status: number;
  ok: boolean;
  statusText: string;
  payload: unknown;
}

async function receive(response: Response): Promise<Answer> {
  const raw = response.status === 204 ? "" : await response.text();

  return {
    status: response.status,
    ok: response.ok,
    statusText: response.statusText,
    payload: raw ? parseBody(raw) : undefined,
  };
}

function unwrap<T>(answer: Answer): T {
  if (!answer.ok) {
    throw new ApiError(
      errorMessage(answer.payload, answer),
      answer.status,
      answer.payload,
    );
  }

  return answer.payload as T;
}

function parseBody(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function errorMessage(payload: unknown, answer: Answer): string {
  if (typeof payload === "string" && payload.trim()) return payload;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    // `ProblemDetail.detail`, then `title`, then the fields the older endpoints use.
    for (const key of EXPLANATION_FIELDS) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }

  return `The auth backend answered ${answer.status} ${answer.statusText}`.trim();
}
