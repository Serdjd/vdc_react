import { type NextRequest, NextResponse } from "next/server";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookie-names";
import { languages } from "@/lib/i18n/locales";

/**
 * Route protection for the localized app.
 *
 * The session lives in an httpOnly cookie, so the middleware can only check that it exists: an
 * expired session is detected by the API client, which clears it on the first rejected refresh.
 */

const LOGIN_SECTION = "login";
const DASHBOARD_SECTION = "home";

export function middleware(request: NextRequest) {
  const [locale, section] = request.nextUrl.pathname.split("/").filter(Boolean);

  if (!locale || !languages.some((language) => language === locale)) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has(REFRESH_TOKEN_COOKIE);

  if (section === DASHBOARD_SECTION && !hasSession) {
    return redirectTo(request, `/${locale}/${LOGIN_SECTION}`);
  }

  if (section === LOGIN_SECTION && hasSession) {
    return redirectTo(request, `/${locale}/${DASHBOARD_SECTION}`);
  }

  return NextResponse.next();
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";

  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|locales|.*\\..*).*)",
  ],
};
