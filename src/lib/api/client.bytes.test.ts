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

import { type ApiRequestOptions, apiRequest, apiRequestBytes } from "./client";

const PREVIOUS_BACKEND_URL = process.env.BACKEND_URL;

const SESSION = {
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: Date.now() + 3_600_000,
};

const ROTATED = {
  accessToken: "rotated",
  refreshToken: "refresh-2",
  expiresAt: Date.now() + 7_200_000,
};

/** One answer both request kinds can read: JSON text and the same bytes as an array buffer. */
function answer(status: number, body: unknown): Response {
  const raw =
    body === undefined
      ? ""
      : typeof body === "string"
        ? body
        : JSON.stringify(body);

  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => raw,
    arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
  } as unknown as Response;
}

const fetchMock = vi.fn();

interface RequestKind {
  name: string;
  accept: string;
  call: (options?: ApiRequestOptions) => Promise<unknown>;
}

/** Both request kinds share the session pipeline, so every rule is pinned on each of them. */
const KINDS: RequestKind[] = [
  {
    name: "apiRequest",
    accept: "application/json",
    call: (options) => apiRequest("/thing", options),
  },
  {
    name: "apiRequestBytes",
    accept: "*/*",
    call: (options) => apiRequestBytes("/thing", options),
  },
];

beforeAll(() => {
  process.env.BACKEND_URL = "http://backend.test";
});

afterAll(() => {
  if (PREVIOUS_BACKEND_URL === undefined) delete process.env.BACKEND_URL;
  else process.env.BACKEND_URL = PREVIOUS_BACKEND_URL;
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  sessionStore.getSession.mockResolvedValue(SESSION);
  sessionStore.needsRefresh.mockReturnValue(false);
  sessionStore.hasUnknownExpiry.mockReturnValue(false);
  sessionStore.clearSession.mockResolvedValue(undefined);
  sessionStore.saveSession.mockResolvedValue(undefined);
  rotation.exchangeSession.mockResolvedValue({
    status: "unavailable",
    detail: "the backend did not answer",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(KINDS)("$name session pipeline", (kind) => {
  it("declares the accept header of its request kind", async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { id: 1 }));

    await kind.call();

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("accept")).toBe(kind.accept);
  });

  it("rotates a session that needs refresh before calling the backend", async () => {
    sessionStore.needsRefresh.mockReturnValue(true);
    rotation.exchangeSession.mockResolvedValue({
      status: "rotated",
      session: ROTATED,
    });
    fetchMock.mockResolvedValueOnce(answer(200, { id: 1 }));

    await kind.call();

    expect(rotation.exchangeSession).toHaveBeenCalledWith(SESSION);
    expect(sessionStore.saveSession).toHaveBeenCalledWith(ROTATED);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer rotated",
    );
  });

  it("replays once with the rotated token after an unauthenticated answer", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(401, { detail: "Unauthorized" }))
      .mockResolvedValueOnce(answer(200, { id: 1 }));
    rotation.exchangeSession.mockResolvedValue({
      status: "rotated",
      session: ROTATED,
    });

    await kind.call();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sessionStore.saveSession).toHaveBeenCalledWith(ROTATED);
    const [, first] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, second] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(new Headers(first.headers).get("authorization")).toBe(
      "Bearer access",
    );
    expect(new Headers(second.headers).get("authorization")).toBe(
      "Bearer rotated",
    );
  });

  it("does not refresh a genuine 403 permission denial", async () => {
    fetchMock.mockResolvedValueOnce(answer(403, { detail: "Access Denied" }));

    const error = await kind.call().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(403);
    expect(rotation.exchangeSession).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the session when the backend refuses the refresh", async () => {
    fetchMock.mockResolvedValueOnce(answer(401, { detail: "Unauthorized" }));
    rotation.exchangeSession.mockResolvedValue({ status: "rejected" });

    const error = await kind.call().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(401);
    expect(sessionStore.clearSession).toHaveBeenCalled();
    expect(sessionStore.saveSession).not.toHaveBeenCalled();
  });

  it("keeps the session when the refresh could not run", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(answer(401, { detail: "Unauthorized" }));
    rotation.exchangeSession.mockResolvedValue({
      status: "unavailable",
      detail: "connection refused",
    });

    const error = await kind.call().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(sessionStore.clearSession).not.toHaveBeenCalled();
    expect(sessionStore.saveSession).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalled();
  });

  it("does not rotate during a render and fails as unauthenticated", async () => {
    sessionStore.needsRefresh.mockReturnValue(true);

    const error = await kind
      .call({ mayRotateSession: false })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(401);
    expect(rotation.exchangeSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces the answer without refreshing when rotation is not allowed", async () => {
    fetchMock.mockResolvedValueOnce(answer(401, { detail: "Unauthorized" }));

    const error = await kind
      .call({ mayRotateSession: false })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(401);
    expect(rotation.exchangeSession).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("omits Authorization and does not read the session for an anonymous request", async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { id: 1 }));

    await kind.call({ authenticated: false });

    expect(sessionStore.getSession).not.toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("authorization")).toBeNull();
  });

  it("fails as unauthenticated before fetching when there is no session", async () => {
    sessionStore.getSession.mockResolvedValue(null);

    const error = await kind.call().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    if (!(error instanceof ApiError)) throw new Error("expected an ApiError");
    expect(error.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
