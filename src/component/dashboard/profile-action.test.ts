import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({
  ownProfile: vi.fn(),
  setOwnPrimaryInstrument: vi.fn(),
}));

vi.mock("@/lib/api/endpoints/members", () => endpoints);

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock("next/cache", () => cache);

import { profileAction } from "./profile-action";

const INITIAL = { status: "idle" as const };

const PROFILE = {
  id: 1,
  fullName: "Sergio Doblado Muñoz",
  photoPath: null,
  section: "Maderas",
  playedInstruments: [
    { id: 5, name: "Clarinete", primary: true },
    { id: 8, name: "Saxofón", primary: false },
  ],
  attendance: [],
};

function instrumentForm(value?: string, lng = "es"): FormData {
  const form = new FormData();

  if (value !== undefined) form.set("playedInstrumentTypeId", value);
  if (lng) form.set("lng", lng);

  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  endpoints.ownProfile.mockResolvedValue(PROFILE);
  endpoints.setOwnPrimaryInstrument.mockResolvedValue({
    ...PROFILE,
    playedInstruments: [
      { id: 5, name: "Clarinete", primary: false },
      { id: 8, name: "Saxofón", primary: true },
    ],
  });
});

describe("profileAction", () => {
  it("refuses a missing instrument id without reading or writing", async () => {
    const state = await profileAction(INITIAL, instrumentForm());

    expect(state).toEqual({ status: "error", code: "missingInstrument" });
    expect(endpoints.ownProfile).not.toHaveBeenCalled();
    expect(endpoints.setOwnPrimaryInstrument).not.toHaveBeenCalled();
  });

  it("refuses an instrument id that is not a positive integer", async () => {
    const state = await profileAction(INITIAL, instrumentForm("abc"));

    expect(state.code).toBe("missingInstrument");
    expect(endpoints.ownProfile).not.toHaveBeenCalled();
    expect(endpoints.setOwnPrimaryInstrument).not.toHaveBeenCalled();
  });

  it("refuses an instrument the member does not play", async () => {
    const state = await profileAction(INITIAL, instrumentForm("9"));

    expect(state).toEqual({ status: "error", code: "notOwnInstrument" });
    expect(endpoints.ownProfile).toHaveBeenCalledTimes(1);
    expect(endpoints.setOwnPrimaryInstrument).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("writes the picked instrument and revalidates the profile page", async () => {
    const state = await profileAction(INITIAL, instrumentForm("8", "es"));

    expect(endpoints.setOwnPrimaryInstrument).toHaveBeenCalledWith({
      playedInstrumentTypeId: 8,
    });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/es/dashboard/profile");
    expect(state).toEqual({ status: "idle" });
  });

  it("maps a refused permission to the translated forbidden code with its detail", async () => {
    endpoints.setOwnPrimaryInstrument.mockRejectedValue(
      new ApiError("Access Denied", 403, { detail: "Access Denied" }),
    );

    const state = await profileAction(INITIAL, instrumentForm("8"));

    expect(state).toEqual({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
    });
  });

  it("reports an unreachable backend as offline", async () => {
    endpoints.setOwnPrimaryInstrument.mockRejectedValue(
      new Error("connection refused"),
    );

    const state = await profileAction(INITIAL, instrumentForm("8"));

    expect(state).toEqual({ status: "error", code: "offline" });
  });
});
