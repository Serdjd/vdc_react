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
import {
  memberProfile,
  updateOwnProfile,
  uploadOwnPhoto,
} from "./endpoints/members";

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

  it("keeps sending JSON bodies with the JSON content type", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { id: 1 }));

    await apiRequest("/people", {
      method: "POST",
      body: { fullName: "Sergio", phone: "600123456" },
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("content-type")).toBe(
      "application/json",
    );
    expect(init.body).toBe(
      JSON.stringify({ fullName: "Sergio", phone: "600123456" }),
    );
  });

  it("passes a FormData body through untouched without a JSON content type", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        photoPath: "/photos/1.jpg",
        contentType: "image/jpeg",
        size: 3,
      }),
    );
    const body = new FormData();
    body.set(
      "image",
      new File([new Uint8Array([1, 2, 3])], "avatar.jpg", {
        type: "image/jpeg",
      }),
    );

    await apiRequest("/members/me/photo", { method: "PUT", body });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/members/me/photo");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(body);
    const headers = new Headers(init.headers);
    expect(headers.get("content-type")).toBeNull();
    expect(headers.get("authorization")).toBe("Bearer access");
  });

  it("throws ApiError with the decoded detail when a FormData upload is rejected", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(400, { detail: "La imagen no es válida" }),
    );
    const body = new FormData();
    body.set("image", new File(["abc"], "avatar.jpg", { type: "image/jpeg" }));

    const error = await apiRequest("/members/me/photo", {
      method: "PUT",
      body,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(400);
    expect(error.message).toBe("La imagen no es válida");
    expect(error.body).toEqual({ detail: "La imagen no es válida" });
  });

  it("replays a FormData body after rotating the session on an unauthenticated answer", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { detail: "Unauthorized" }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          photoPath: "/photos/1.jpg",
          contentType: "image/png",
          size: 1,
        }),
      );
    rotation.exchangeSession.mockResolvedValueOnce({
      status: "rotated",
      session: {
        accessToken: "rotated",
        refreshToken: "refresh-2",
        expiresAt: Date.now() + 3_600_000,
      },
    });
    const body = new FormData();
    body.set("image", new File(["x"], "a.png", { type: "image/png" }));

    const answer = await apiRequest("/members/me/photo", {
      method: "PUT",
      body,
    });

    expect(answer).toEqual({
      photoPath: "/photos/1.jpg",
      contentType: "image/png",
      size: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit][]) {
      expect(init.body).toBe(body);
      expect(new Headers(init.headers).get("content-type")).toBeNull();
    }
    expect(
      new Headers(
        (fetchMock.mock.calls[1] as [string, RequestInit])[1].headers,
      ).get("authorization"),
    ).toBe("Bearer rotated");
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

describe("member profile endpoints", () => {
  it("updates the own profile over PUT /members/me/profile with a JSON body", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { id: 1 }));
    const body = {
      fullName: "Sergio Doblado Muñoz",
      phone: "600123456",
      email: "sergio@ejemplo.com",
    };

    await updateOwnProfile(body);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/members/me/profile");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(JSON.stringify(body));
    expect(new Headers(init.headers).get("content-type")).toBe(
      "application/json",
    );
  });

  it("uploads the own photo over PUT /members/me/photo with multipart FormData", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        photoPath: "/photos/1.jpg",
        contentType: "image/jpeg",
        size: 3,
      }),
    );
    const body = new FormData();
    body.set("image", new File(["abc"], "avatar.jpg", { type: "image/jpeg" }));

    await uploadOwnPhoto(body);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/members/me/photo");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(body);
    expect(new Headers(init.headers).get("content-type")).toBeNull();
  });

  it("reads one member profile over GET /members/{id}/profile with the session options", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { id: 3 }));
    const options = { mayRotateSession: false, timeoutMs: 2_000 };

    await memberProfile(3, options);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://backend.test/members/3/profile");
    expect(init.method).toBe("GET");
    expect(init.signal).toBeDefined();
  });
});
