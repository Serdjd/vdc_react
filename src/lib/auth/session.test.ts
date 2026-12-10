import { describe, expect, it } from "vitest";
import { sessionFromAuthResponse } from "./session";

const ISSUED_AT = 1_800_000_000_000;

describe("sessionFromAuthResponse", () => {
  it("reads tokenExpiresIn as milliseconds, which is what the contract documents", () => {
    // A one-hour token: the backend answers 3_600_000 while the JWT's `exp - iat` is 3600 seconds.
    const session = sessionFromAuthResponse(
      { token: "access", refreshToken: "refresh", tokenExpiresIn: 3_600_000 },
      ISSUED_AT,
    );

    expect(session.expiresAt).toBe(ISSUED_AT + 3_600_000);
  });

  it("keeps a token that never expires from being treated as expired", () => {
    const session = sessionFromAuthResponse(
      { token: "access", refreshToken: "refresh", tokenExpiresIn: 0 },
      ISSUED_AT,
    );

    expect(session.expiresAt).toBe(0);
  });

  it("carries the two tokens through unchanged", () => {
    const session = sessionFromAuthResponse(
      { token: "access", refreshToken: "refresh", tokenExpiresIn: 60_000 },
      ISSUED_AT,
    );

    expect(session).toEqual({
      accessToken: "access",
      refreshToken: "refresh",
      expiresAt: ISSUED_AT + 60_000,
    });
  });
});
