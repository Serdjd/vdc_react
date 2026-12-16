import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ApiError } from "./errors";

const sessionStore = vi.hoisted(() => ({
  getSession: vi.fn(),
  clearSession: vi.fn(),
  hasUnknownExpiry: vi.fn(),
  needsRefresh: vi.fn(),
  saveSession: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => sessionStore);

const rotation = vi.hoisted(() => ({ exchangeSession: vi.fn() }));

vi.mock("@/lib/auth/rotation", () => rotation);

import { apiRequest, apiRequestBytes } from "./client";

const PREVIOUS_BACKEND_URL = process.env.BACKEND_URL;

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Forbidden",
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
    arrayBuffer: async () => new ArrayBuffer(0),
  } as unknown as Response;
}

function bytesResponse(bytes: Uint8Array, contentType: string): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    headers: new Headers({ "content-type": contentType }),
    text: async () => {
      throw new Error("a binary answer must be read as bytes");
    },
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as Response;
}

const fetchMock = vi.fn();

beforeAll(() => {
  process.env.BACKEND_URL = "http://backend.test";
});

afterAll(() => {
  if (PREVIOUS_BACKEND_URL === undefined) delete process.env.BACKEND_URL;
  else process.env.BACKEND_URL = PREVIOUS_BACKEND_URL;
});

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  sessionStore.getSession.mockResolvedValue({
    accessToken: "access",
    refreshToken: "refresh",
    expiresAt: Date.now() + 3_600_000,
  });
  sessionStore.needsRefresh.mockReturnValue(false);
  sessionStore.hasUnknownExpiry.mockReturnValue(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("decodes the JSON body of an authenticated GET with the session token", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { id: 3, fullName: "Sergio" }),
    );

    const person = await apiRequest<{ id: number; fullName: string }>(
      "/people/3",
    );

    expect(person).toEqual({ id: 3, fullName: "Sergio" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/people/3");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    const headers = new Headers(init.headers);
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("authorization")).toBe("Bearer access");
  });

  it("throws ApiError with the status and the decoded detail on a non-ok answer", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, { detail: "Access Denied" }),
    );

    const error = await apiRequest("/people").catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(403);
    expect(error.message).toBe("Access Denied");
    expect(error.body).toEqual({ detail: "Access Denied" });
    expect(rotation.exchangeSession).not.toHaveBeenCalled();
  });
});

describe("apiRequestBytes", () => {
  it("returns the bytes, the status and the content type of a binary answer", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    fetchMock.mockResolvedValueOnce(bytesResponse(bytes, "image/png"));

    const answer = await apiRequestBytes("/members/1/photo");

    expect(answer.status).toBe(200);
    expect(answer.contentType).toBe("image/png");
    expect(new Uint8Array(answer.bytes)).toEqual(bytes);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/members/1/photo");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer access",
    );
  });

  it("throws ApiError on a non-ok binary answer", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(404, { detail: "Not Found" }));

    const error = await apiRequestBytes("/members/9/photo").catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(404);
    expect(error.message).toBe("Not Found");
  });
});
