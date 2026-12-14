import { type NextRequest, NextResponse } from "next/server";
import { localPath, loginPathFor, originFromHeaders } from "@/lib/auth/refresh";
import { exchangeSession, type RotationOutcome } from "@/lib/auth/rotation";
import {
  expiredSessionCookies,
  getSession,
  refreshAttemptCookie,
  sessionCookies,
} from "@/lib/auth/session";

/**
 * `GET /api/auth/refresh` — rotates the session and persists it on this response.
 *
 * A server component cannot write cookies, so a page whose access token is expired or of unknown
 * age redirects here instead of rendering an empty dashboard; the browser then comes back to
 * `next` with a usable session. Next documents this shape for auth callbacks:
 * `NextResponse.redirect` plus `response.cookies.set`.
 *
 * A failed rotation expires the cookies and lands the user on the login screen — never back on
 * `next`. A successful one records a short-lived marker on the way back, so a session the backend
 * still rejects makes the page degrade on the next pass instead of bouncing here forever.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const next = localPath(request.nextUrl.searchParams.get("next"));
  const session = await getSession();
  const outcome: RotationOutcome = session
    ? await exchangeSession(session)
    : { status: "rejected" };

  if (outcome.status === "unavailable") {
    console.error("[auth] the session could not be rotated", outcome.detail);
  }

  // Only a backend that refused the pair ends the session. When it merely did not answer, the
  // cookies stay and the browser goes back to `next` with the attempt marker: that render degrades
  // instead of bouncing here, and the user keeps a session that may still be good.
  const destination = outcome.status === "rejected" ? loginPathFor(next) : next;
  // Not `request.nextUrl.origin`: that is the bind address (`0.0.0.0` in the container).
  const origin = originFromHeaders(request.headers, request.nextUrl.origin);
  const response = NextResponse.redirect(new URL(destination, origin));

  for (const cookie of cookiesFor(outcome)) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }

  return response;
}

/** The cookies this outcome writes onto the redirect. */
function cookiesFor(outcome: RotationOutcome) {
  if (outcome.status === "rotated") {
    return [...sessionCookies(outcome.session), refreshAttemptCookie()];
  }

  if (outcome.status === "rejected") return expiredSessionCookies();

  return [refreshAttemptCookie()];
}
