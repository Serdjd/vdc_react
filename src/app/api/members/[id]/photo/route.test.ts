// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({ apiRequestBytes: vi.fn() }));

import { apiRequestBytes } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { GET } from "./route";

const apiRequestBytesMock = vi.mocked(apiRequestBytes);

function call(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/members/${id}/photo`), {
    params: Promise.resolve({ id }),
  });
}

beforeEach(() => {
  apiRequestBytesMock.mockReset();
});

describe("GET /api/members/[id]/photo", () => {
  it.each(["abc", "0", "-1", "1.5", ""])(
    "answers 400 without calling the backend for id %j",
    async (id) => {
      const response = await call(id);

      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.text()).toBe("");
      expect(apiRequestBytesMock).not.toHaveBeenCalled();
    },
  );

  it("answers 401 with an empty body when the session is missing", async () => {
    apiRequestBytesMock.mockRejectedValue(
      new ApiError("No active session.", 401, null),
    );

    const response = await call("1");

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe("");
  });

  it.each([401, 403, 404])(
    "forwards %i without leaking the upstream explanation",
    async (status) => {
      const secret = "upstream-detail-should-not-leak";
      apiRequestBytesMock.mockRejectedValue(
        new ApiError(secret, status, { detail: secret }),
      );

      const response = await call("1");

      expect(response.status).toBe(status);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("content-type")).toBeNull();
      const body = await response.text();
      expect(body).toBe("");
      expect(body).not.toContain(secret);
    },
  );

  it.each([400, 401, 403, 404])(
    "keeps the log quiet when the upstream answers %i",
    async (status) => {
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      apiRequestBytesMock.mockRejectedValue(
        new ApiError("Nope", status, { detail: "nope" }),
      );

      const response = await call("1");

      expect(response.status).toBe(status);
      expect(errorLog).not.toHaveBeenCalled();
    },
  );

  it.each([500, 502, 503])(
    "logs an upstream %i failure with the member and status but without its body",
    async (status) => {
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      const secret = "upstream-body-secret";
      apiRequestBytesMock.mockRejectedValue(
        new ApiError("Upstream failed", status, { detail: secret }),
      );

      const response = await call("7");

      expect(response.status).toBe(status);
      expect(errorLog).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(errorLog.mock.calls[0]);
      expect(logged).toContain("7");
      expect(logged).toContain(String(status));
      expect(logged).not.toContain(secret);
    },
  );

  it("answers 502 when the proxy itself fails unexpectedly", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    apiRequestBytesMock.mockRejectedValue(new Error("boom"));

    const response = await call("1");

    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(errorLog).toHaveBeenCalled();
  });

  it("returns the image bytes with the upstream type and a bounded timeout", async () => {
    apiRequestBytesMock.mockResolvedValue({
      status: 200,
      contentType: "image/jpeg",
      bytes: new Uint8Array([1, 2, 3, 4]).buffer,
    });

    const response = await call("1");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3, 4]),
    );
    expect(apiRequestBytesMock).toHaveBeenCalledWith("/members/1/photo", {
      timeoutMs: 5000,
    });
  });

  it.each(["text/html", "application/json", null])(
    "answers application/octet-stream when the upstream type is %s",
    async (contentType) => {
      apiRequestBytesMock.mockResolvedValue({
        status: 200,
        contentType,
        bytes: new ArrayBuffer(2),
      });

      const response = await call("1");

      expect(response.headers.get("content-type")).toBe(
        "application/octet-stream",
      );
      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );
});
