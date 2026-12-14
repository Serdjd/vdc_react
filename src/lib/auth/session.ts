import { cookies } from "next/headers";
import type { AuthResponse } from "@/lib/api/types";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_ATTEMPT_COOKIE,
  REFRESH_TOKEN_COOKIE,
  SESSION_EXPIRES_AT_COOKIE,
} from "./cookie-names";

/**
 * Server-side session stored in httpOnly cookies.
 *
 * The refresh token is the anchor: as long as it is present the user is considered logged in,
 * even when the short-lived access token has already expired. `needsRefresh` decides whether the
 * client has to exchange it before the next call.
 */

const REFRESH_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const MIN_ACCESS_TOKEN_MAX_AGE_SECONDS = 60;
/** The marker only has to outlive the redirect it marks. */
const REFRESH_ATTEMPT_COOKIE_MAX_AGE_SECONDS = 60;
const DEFAULT_REFRESH_SKEW_MS = 30_000;

const isProduction = process.env.NODE_ENV === "production";

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds at which the access token stops being valid. 0 when unknown. */
  expiresAt: number;
}

/** Every session cookie, in the order it is written. */
export const SESSION_COOKIE_NAMES = [
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  SESSION_EXPIRES_AT_COOKIE,
] as const;

/**
 * One session cookie, ready for either cookie jar.
 *
 * `cookies()` can only be written from a server action or a route handler; a route handler also has
 * to be able to expire the session on a redirect response, so the values live here and both callers
 * apply them.
 */
export interface SessionCookie {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    sameSite: "lax";
    secure: boolean;
    path: string;
    maxAge: number;
  };
}

/** Next refuses cookie writes outside an action or a route handler. */
export class SessionPersistenceError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SessionPersistenceError";
  }
}

const PERSISTENCE_FAILURE =
  "The session cookies can only be written from a server action or a route handler.";

function cookieOptions(): Omit<SessionCookie["options"], "maxAge"> {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    path: "/",
  };
}

/** The cookies that carry `session`, with the lifetimes the session implies. */
export function sessionCookies(session: Session): SessionCookie[] {
  const options = cookieOptions();
  const accessTokenMaxAge = Math.max(
    MIN_ACCESS_TOKEN_MAX_AGE_SECONDS,
    Math.floor((session.expiresAt - Date.now()) / 1000),
  );

  return [
    {
      name: ACCESS_TOKEN_COOKIE,
      value: session.accessToken,
      // The lifetime of the token it carries, with a floor so a token that is already near its end
      // still arrives. The rotation does not need this value: since `auth-openapi_2` it takes only
      // the refresh token. `SESSION_EXPIRES_AT_COOKIE` stays the source of truth for staleness, and
      // the refresh cookie slides 30 days on every rotation.
      options: {
        ...options,
        maxAge:
          session.expiresAt > 0
            ? accessTokenMaxAge
            : REFRESH_TOKEN_MAX_AGE_SECONDS,
      },
    },
    {
      name: REFRESH_TOKEN_COOKIE,
      value: session.refreshToken,
      options: { ...options, maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS },
    },
    {
      name: SESSION_EXPIRES_AT_COOKIE,
      value: String(session.expiresAt),
      options: { ...options, maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS },
    },
  ];
}

/** The same cookies already expired, so a browser holding them drops them. */
export function expiredSessionCookies(): SessionCookie[] {
  return [...SESSION_COOKIE_NAMES, REFRESH_ATTEMPT_COOKIE].map((name) => ({
    name,
    value: "",
    options: { ...cookieOptions(), maxAge: 0 },
  }));
}

/**
 * Short-lived marker written when the browser is sent back from the refresh route.
 *
 * It is what stops the page and the route from bouncing: the page redirects at most once per
 * attempt, and a session the backend still rejects degrades instead of redirecting again.
 */
export function refreshAttemptCookie(): SessionCookie {
  return {
    name: REFRESH_ATTEMPT_COOKIE,
    value: "1",
    options: {
      ...cookieOptions(),
      maxAge: REFRESH_ATTEMPT_COOKIE_MAX_AGE_SECONDS,
    },
  };
}

/** True when this browser was already sent through the refresh route recently. */
export async function refreshWasAttempted(): Promise<boolean> {
  const cookieStore = await cookies();

  return Boolean(cookieStore.get(REFRESH_ATTEMPT_COOKIE)?.value);
}

/**
 * Converts the backend `AuthResponse` into a session.
 *
 * `tokenExpiresIn` arrives in **milliseconds** — a one-hour token answers `3600000`, and the token's
 * own `exp - iat` is 3600 seconds. The contract documents the unit for exactly this reason: the
 * field used to be read as seconds here, which put the recorded expiry forty-one days out and hid a
 * session that had already expired from every proactive rotation.
 */
export function sessionFromAuthResponse(
  auth: AuthResponse,
  issuedAt = Date.now(),
): Session {
  const lifetimeMs = Math.max(0, auth.tokenExpiresIn);

  return {
    accessToken: auth.token,
    refreshToken: auth.refreshToken,
    expiresAt: lifetimeMs > 0 ? issuedAt + lifetimeMs : 0,
  };
}

/**
 * True when the access token is missing or about to expire, so the session must be refreshed
 * before it is used.
 */
export function needsRefresh(
  session: Session,
  now = Date.now(),
  skewMs = DEFAULT_REFRESH_SKEW_MS,
): boolean {
  if (!session.accessToken) return true;
  if (session.expiresAt === 0) return false;

  return session.expiresAt - skewMs <= now;
}

/**
 * True when the session carries a token but cannot prove it is still valid.
 *
 * `expiresAt` is `0` for a session stored before its expiry was recorded, so `needsRefresh` cannot
 * judge it. A caller allowed to rotate asks the backend for a fresh token instead of trusting the
 * stored one; a caller that cannot persist the rotation sends it as-is and lets the answer decide.
 */
export function hasUnknownExpiry(session: Session): boolean {
  return Boolean(session.accessToken) && session.expiresAt === 0;
}

/** Reads the current session, or `null` when there is no refresh token. */
export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) return null;

  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  const rawExpiresAt = Number(
    cookieStore.get(SESSION_EXPIRES_AT_COOKIE)?.value ?? 0,
  );

  return {
    accessToken,
    refreshToken,
    expiresAt:
      Number.isFinite(rawExpiresAt) && rawExpiresAt > 0 ? rawExpiresAt : 0,
  };
}

/**
 * Persists the session returned by `/auth/login`, `/auth/signup` or `/auth/refresh`.
 *
 * Cookie mutation is only allowed while handling an action or a route handler. A refusal is raised
 * as `SessionPersistenceError` rather than swallowed: a rotated refresh token that never reaches
 * the browser leaves it holding an invalidated one, so the caller has to learn about it.
 */
export async function saveSession(session: Session): Promise<void> {
  const cookieStore = await cookies();

  try {
    for (const cookie of sessionCookies(session)) {
      cookieStore.set(cookie.name, cookie.value, cookie.options);
    }
  } catch (cause) {
    throw new SessionPersistenceError(PERSISTENCE_FAILURE, { cause });
  }
}

/** Removes every session cookie. */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();

  try {
    for (const name of [...SESSION_COOKIE_NAMES, REFRESH_ATTEMPT_COOKIE]) {
      cookieStore.delete(name);
    }
  } catch (cause) {
    throw new SessionPersistenceError(PERSISTENCE_FAILURE, { cause });
  }
}
