import { beforeEach, describe, expect, it, vi } from "vitest";

const redirect = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ redirect }));

import LegacyRegisterPage from "./page";

describe("legacy register redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards the invitation token to the registry route", async () => {
    await LegacyRegisterPage({
      params: Promise.resolve({ lng: "es" }),
      searchParams: Promise.resolve({
        token: "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b",
      }),
    });

    expect(redirect).toHaveBeenCalledWith(
      "/es/registry?token=3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b",
    );
  });

  it("forwards to the registry route without a query when no token arrived", async () => {
    await LegacyRegisterPage({
      params: Promise.resolve({ lng: "en" }),
      searchParams: Promise.resolve({}),
    });

    expect(redirect).toHaveBeenCalledWith("/en/registry");
  });
});
