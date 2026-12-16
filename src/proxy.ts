import { type NextRequest, NextResponse } from "next/server";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookie-names";
import { languages } from "@/lib/i18n/locales";

/**
 * Route protection for the localized app.
 *
 * The session lives in an httpOnly cookie, so the middleware can only check that it exists: an
 * expired session is detected by the API client, which clears it on the first rejected refresh.
 *
 * `/login` and `/registry` are the only public routes: they are the two halves of the auth screens,
 * so a visitor without a session reaches them and a session-holder is sent away from them. The
 * legacy `/register` only redirects to `/registry` and stays public for the same reason.
 */

const LOGIN_SECTION = "login";
const REGISTRY_SECTION = "registry";
/** `/registry` signs up; `/register` is the old path and only forwards the invitation token. */
const LEGACY_REGISTER_SECTION = "register";
const DASHBOARD_SECTION = "dashboard";
/** `/home` was the dashboard before it moved, so it keeps the same protection and then redirects. */
const LEGACY_DASHBOARD_SECTION = "home";

/** The screens a visitor without a session is allowed to see. */
const AUTH_SECTIONS = [
  LOGIN_SECTION,
  REGISTRY_SECTION,
  LEGACY_REGISTER_SECTION,
];

export function proxy(request: NextRequest) {
  const [locale, section] = request.nextUrl.pathname.split("/").filter(Boolean);

  if (!locale || !languages.some((language) => language === locale)) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has(REFRESH_TOKEN_COOKIE);
  const wantsDashboard =
    section === DASHBOARD_SECTION || section === LEGACY_DASHBOARD_SECTION;

  if (wantsDashboard && !hasSession) {
    return redirectTo(request, `/${locale}/${LOGIN_SECTION}`);
  }

  if (wantsDashboard && section === LEGACY_DASHBOARD_SECTION) {
    return redirectTo(request, `/${locale}/${DASHBOARD_SECTION}`);
  }

  if (section && AUTH_SECTIONS.includes(section) && hasSession) {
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
