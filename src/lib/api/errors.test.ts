import { describe, expect, it } from "vitest";
import {
  ApiError,
  failureCodeFor,
  isAuthenticationFailure,
} from "@/lib/api/errors";

/** A rejection as the client would raise it: a status plus the decoded body. */
function rejected(status: number, body: unknown = null): ApiError {
  return new ApiError(`The backend answered ${status}`, status, body);
}

describe("failureCodeFor", () => {
  it("classifies a 400 as an invalid request", () => {
    const error = rejected(400, { detail: "name must not be blank" });

    expect(failureCodeFor(error)).toBe("invalid");
  });

  it("classifies a 422 as an invalid request", () => {
    const error = rejected(422, { detail: "size is not a valid uniform size" });

    expect(failureCodeFor(error)).toBe("invalid");
  });

  it("classifies a 403 as a missing permission", () => {
    const error = rejected(403, { detail: "You are not allowed to do that." });

    expect(failureCodeFor(error)).toBe("forbidden");
  });

  it("classifies a 404 as a missing record", () => {
    const error = rejected(404, { detail: "Item 42 was not found" });

    expect(failureCodeFor(error)).toBe("notFound");
  });

  it("classifies a 500 as the generic backend failure", () => {
    const error = rejected(500, { detail: "Internal server error" });

    expect(failureCodeFor(error)).toBe("backend");
  });

  it("classifies a rejection that is not an ApiError as the generic backend failure", () => {
    expect(failureCodeFor(new Error("the connection was reset"))).toBe(
      "backend",
    );
    expect(failureCodeFor(undefined)).toBe("backend");
    expect(failureCodeFor("offline")).toBe("backend");
  });
});

describe("isAuthenticationFailure", () => {
  it("keeps a 401 as an authentication failure", () => {
    const error = rejected(401);

    expect(isAuthenticationFailure(error.status, error.body)).toBe(true);
    expect(error.isUnauthorized).toBe(true);
  });

  it("keeps treating a 403 that reports an expired JWT as an authentication failure", () => {
    const error = rejected(403, {
      detail: "JWT expired at 2026-01-01T00:00:00Z",
    });

    expect(isAuthenticationFailure(error.status, error.body)).toBe(true);
    expect(error.isUnauthorized).toBe(true);
  });

  it("keeps a permission 403 out of the rotation path", () => {
    const error = rejected(403, {
      type: "about:blank",
      title: "Forbidden",
      status: 403,
      detail: "You are not allowed to change the catalogs.",
    });

    expect(isAuthenticationFailure(error.status, error.body)).toBe(false);
    expect(error.isUnauthorized).toBe(false);
  });
});
