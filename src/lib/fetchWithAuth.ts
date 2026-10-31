/**
 * Server-side fetch helper that automatically reads the JWT from the
 * httpOnly cookie and attaches it as `Authorization: Bearer <token>`.
 *
 * Only usable in Server Components, Server Actions, and Route Handlers.
 */
import { cookies } from "next/headers";
import { AUTH_COOKIE } from "@/lib/auth";

const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";

export async function getToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(AUTH_COOKIE)?.value;
}

export async function fetchWithAuth(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getToken();

  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${BACKEND}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

