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

/** Rotated session, or `null` when the backend rejected the refresh token. */
export async function exchangeSession(
  session: Session,
): Promise<Session | null> {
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

  if (!response.ok) return null;

  return sessionFromAuthResponse((await response.json()) as AuthResponse);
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
