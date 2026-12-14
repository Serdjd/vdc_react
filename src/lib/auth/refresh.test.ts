import { describe, expect, it } from "vitest";
import { originFromHeaders } from "./refresh";

const BOUND_ORIGIN = "http://0.0.0.0:3030";

describe("originFromHeaders", () => {
  it("uses the Host header the browser dialled, not the address the server bound to", () => {
    const headers = new Headers({ host: "192.168.0.253:3030" });

    expect(originFromHeaders(headers, BOUND_ORIGIN)).toBe(
      "http://192.168.0.253:3030",
    );
  });

  it("keeps the public scheme and host the Tunnel forwarded", () => {
    const headers = new Headers({
      host: "banda.example.com",
      "x-forwarded-proto": "https",
    });

    expect(originFromHeaders(headers, BOUND_ORIGIN)).toBe(
      "https://banda.example.com",
    );
  });

  it("prefers X-Forwarded-Host over Host when a proxy rewrote it", () => {
    const headers = new Headers({
      host: "web:3030",
      "x-forwarded-host": "banda.example.com",
      "x-forwarded-proto": "https",
    });

    expect(originFromHeaders(headers, BOUND_ORIGIN)).toBe(
      "https://banda.example.com",
    );
  });

  it("takes the first entry when the proxy sends a list", () => {
    const headers = new Headers({
      "x-forwarded-host": "banda.example.com, web:3030",
      "x-forwarded-proto": "https, http",
    });

    expect(originFromHeaders(headers, BOUND_ORIGIN)).toBe(
      "https://banda.example.com",
    );
  });

  it("falls back to the bound origin when there is no Host at all", () => {
    expect(originFromHeaders(new Headers(), BOUND_ORIGIN)).toBe(BOUND_ORIGIN);
  });
});
