import { cookies } from "next/headers";
import type { AuthResponse } from "@/lib/api/types";
import {
  ACCESS_TOKEN_COOKIE,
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
const DEFAULT_REFRESH_SKEW_MS = 30_000;

const isProduction = process.env.NODE_ENV === "production";

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds at which the access token stops being valid. 0 when unknown. */
  expiresAt: number;
}

/** Converts the backend `AuthResponse` into a session, `tokenExpiresIn` being relative seconds. */
export function sessionFromAuthResponse(
  auth: AuthResponse,
  issuedAt = Date.now(),
): Session {
  const lifetimeMs = Math.max(0, auth.tokenExpiresIn) * 1000;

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
 * Cookie mutation is only allowed while handling an action or a route handler. When this runs
 * during a render (a token rotated by a page fetch) the write is refused by Next and the current
 * request still uses the refreshed token, so the failure is not propagated.
 */
export async function saveSession(session: Session): Promise<void> {
  const cookieStore = await cookies();
  const common = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction,
    path: "/",
  };
  const accessTokenMaxAge = Math.max(
    MIN_ACCESS_TOKEN_MAX_AGE_SECONDS,
    Math.floor((session.expiresAt - Date.now()) / 1000),
  );

  try {
    cookieStore.set(ACCESS_TOKEN_COOKIE, session.accessToken, {
      ...common,
      maxAge:
        session.expiresAt > 0
          ? accessTokenMaxAge
          : REFRESH_TOKEN_MAX_AGE_SECONDS,
    });
    cookieStore.set(REFRESH_TOKEN_COOKIE, session.refreshToken, {
      ...common,
      maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS,
    });
    cookieStore.set(SESSION_EXPIRES_AT_COOKIE, String(session.expiresAt), {
      ...common,
      maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS,
    });
  } catch {
    // Next refuses cookie writes outside actions and route handlers; the in-flight request keeps
    // using the rotated token and the next action persists it.
  }
}

/** Removes every session cookie. */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();

  for (const name of [
    ACCESS_TOKEN_COOKIE,
    REFRESH_TOKEN_COOKIE,
    SESSION_EXPIRES_AT_COOKIE,
  ]) {
    try {
      cookieStore.delete(name);
    } catch {
      // Same restriction as `saveSession`: a render cannot mutate cookies.
    }
  }
}
