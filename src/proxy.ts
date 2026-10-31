import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE)?.value;

  const segments = pathname.split("/").filter(Boolean)
  const lng = ["es", "en"].includes(segments[0]) ? segments[0] : "es";

  if (pathname === "/") {
    return NextResponse.redirect(
        new URL(token ? `/${lng}/dashboard` : `/${lng}/login`, request.url),
    );
  }

  // Only protect dashboard routes
  // const isDashboard = pathname.includes("/dashboard");
  const isLogin = pathname.includes("/login");

  // if (isDashboard && !token) {
  //   return NextResponse.redirect(new URL(`/${lng}/login`, request.url));
  // }

  if (isLogin && token) {
    return NextResponse.redirect(new URL(`/${lng}/dashboard`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons|locales).*)"],
};

