import { headers } from "next/headers";
import { apiUrl } from "@/lib/api/config";
import type { AuthResponse } from "@/lib/api/types";
import { type Session, sessionFromAuthResponse } from "./session";

/**
 * Exchange of the refresh token for a new session.
 *
 * It deliberately performs no persistence: a caller that runs inside a server action saves the
 * rotated session with `saveSession`, and the refresh route handler writes the cookies onto its own
 * response, which is the only way to persist them while a render is pending. Exactly one place
 * calls `POST /auth/refresh`, so the fields the backend requires are stated once.
 */

/**
 * What the exchange produced.
 *
 * `rejected` and `unavailable` are deliberately different: only the backend refusing the pair tells
 * us the session is gone. A 5xx, a timeout or an unreachable host says nothing about the refresh
 * token, and treating it as a rejection logged the user out for an outage.
 */
export type RotationOutcome =
  | { status: "rotated"; session: Session }
  | { status: "rejected" }
  | { status: "unavailable"; detail: string };

/**
 * Deadline of the exchange, generous on purpose.
 *
 * Aborting a rotation the backend is still processing loses an answer that cannot be
 * reconstructed: the refresh token would already be consumed while the browser keeps the old one,
 * so the next attempt ends in a login. A short deadline therefore trades a slow success for the very
 * logout this fix removes.
 *
 * The asymmetry is worth stating: an attempt that never reached the backend recovers on the next
 * try, because `unavailable` keeps the session; one whose answer was lost after the commit cannot be
 * recovered by any client, and ends in exactly one login. Only server-side idempotency would close
 * that gap.
 */
const ROTATION_TIMEOUT_MS = 20_000;

/** Rotated session, or why there is none. */
export async function exchangeSession(
  session: Session,
): Promise<RotationOutcome> {
  // Nothing to exchange, so retrying is pointless and the only way forward is a fresh login. This
  // must not be mistaken for an outage.
  if (!session.refreshToken) {
    return { status: "rejected" };
  }

  let response: Response;

  try {
    response = await fetch(apiUrl("/auth/refresh"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      // `auth-openapi_2` reduced `RefreshTokenRequest` to the refresh token: the access token is no
      // longer part of the rotation, which is what lets an expired one be renewed at all. Sending a
      // field the contract does not declare would be rejected by a strict deserializer.
      body: JSON.stringify({
        refreshToken: session.refreshToken,
        userAgent: (await incomingHeader("user-agent")) ?? "unknown",
        ipAddress: await incomingClientIp(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(ROTATION_TIMEOUT_MS),
    });
  } catch (error) {
    return { status: "unavailable", detail: describe(error) };
  }

  if (!response.ok) {
    // A refusal of the pair (400 validation, 401/403, 404 misconfiguration, 409 another rotation
    // in flight, 422) cannot be fixed by retrying the same pair, so the session ends and the user
    // logs in again. Only a backend that could not answer — 5xx, or a 429 asking for patience —
    // leaves the session alone.
    if (
      response.status >= 400 &&
      response.status < 500 &&
      response.status !== 429
    ) {
      return { status: "rejected" };
    }

    return {
      status: "unavailable",
      detail: `the refresh endpoint answered ${response.status}`,
    };
  }

  try {
    const rotated = sessionFromAuthResponse(
      (await response.json()) as AuthResponse,
    );

    // Without both tokens the answer cannot carry a session; persisting it would store empty
    // credentials. The attempt is inconclusive, not a refusal.
    if (!rotated.accessToken || !rotated.refreshToken) {
      return { status: "unavailable", detail: "the answer carried no session" };
    }

    return { status: "rotated", session: rotated };
  } catch (error) {
    return { status: "unavailable", detail: describe(error) };
  }
}

/** Short text of an unknown failure, for the log line of a rotation that could not run. */
function describe(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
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
