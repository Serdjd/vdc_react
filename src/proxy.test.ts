// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookie-names";
import { proxy } from "./proxy";

const ORIGIN = "http://localhost";

function request(
  path: string,
  options: { session?: boolean } = {},
): NextRequest {
  return new NextRequest(`${ORIGIN}${path}`, {
    headers: options.session
      ? { cookie: `${REFRESH_TOKEN_COOKIE}=refresh-token` }
      : {},
  });
}

describe("proxy public auth routes", () => {
  it.each([
    "/es/registry",
    "/es/registry?token=abc",
    "/es/register",
    "/es/login",
  ])("lets a visitor reach %s", (path) => {
    const response = proxy(request(path));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it.each(["/es/registry", "/es/register", "/es/login"])(
    "sends a session-holder from %s to the dashboard",
    (path) => {
      const response = proxy(request(path, { session: true }));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${ORIGIN}/es/dashboard`);
    },
  );
});

describe("proxy dashboard routes", () => {
  it.each(["/es/dashboard", "/es/dashboard/members", "/es/home"])(
    "sends a visitor from %s to the login",
    (path) => {
      const response = proxy(request(path));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${ORIGIN}/es/login`);
    },
  );

  it("forwards a session-holder from the legacy home to the dashboard", () => {
    const response = proxy(request("/es/home", { session: true }));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/es/dashboard`);
  });

  it("lets a session-holder reach the dashboard", () => {
    const response = proxy(request("/es/dashboard", { session: true }));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("proxy routes it does not guard", () => {
  it("passes the photo proxy route through with and without a session", () => {
    for (const session of [false, true]) {
      const response = proxy(request("/api/members/1/photo", { session }));

      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
  });

  it("passes an unsupported locale through", () => {
    const response = proxy(request("/fr/registry"));

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});
