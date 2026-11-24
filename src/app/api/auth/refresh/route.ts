import { type NextRequest, NextResponse } from "next/server";
import { localPath, loginPathFor } from "@/lib/auth/refresh";
import { exchangeSession } from "@/lib/auth/rotation";
import {
  expiredSessionCookies,
  getSession,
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
 * `next` — so a stale session cannot bounce between the page and this route.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const next = localPath(request.nextUrl.searchParams.get("next"));
  const session = await getSession();
  const rotated = session ? await exchangeSession(session) : null;
  const destination = rotated ? next : loginPathFor(next);
  const response = NextResponse.redirect(
    new URL(destination, request.nextUrl.origin),
  );

  for (const cookie of rotated
    ? sessionCookies(rotated)
    : expiredSessionCookies()) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }

  return response;
}
