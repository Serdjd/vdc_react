import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({
  setOwnPlayedInstruments: vi.fn(),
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

function instrumentsForm(
  ids: string[],
  primary?: string,
  lng = "es",
): FormData {
  const form = new FormData();

  for (const id of ids) form.append("playedInstrumentTypeIds", id);
  if (primary !== undefined) {
    form.set("primaryPlayedInstrumentTypeId", primary);
  }
  if (lng) form.set("lng", lng);

  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  endpoints.setOwnPlayedInstruments.mockResolvedValue(PROFILE);
});

describe("profileAction", () => {
  it("refuses an empty instrument set without calling the backend", async () => {
    const state = await profileAction(INITIAL, instrumentsForm([]));

    expect(state).toEqual({ status: "error", code: "missingInstruments" });
    expect(endpoints.setOwnPlayedInstruments).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an id that is not a positive integer", async () => {
    for (const invalid of ["abc", "0", "-1"]) {
      const state = await profileAction(INITIAL, instrumentsForm([invalid]));

      expect(state).toEqual({ status: "error", code: "invalidInstrument" });
    }

    expect(endpoints.setOwnPlayedInstruments).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a primary instrument that is not among the posted instruments", async () => {
    const state = await profileAction(
      INITIAL,
      instrumentsForm(["5", "8"], "9"),
    );

    expect(state).toEqual({ status: "error", code: "invalidPrimary" });
    expect(endpoints.setOwnPlayedInstruments).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a posted primary field that carries no valid id", async () => {
    for (const invalid of ["", "abc", "0"]) {
      const state = await profileAction(
        INITIAL,
        instrumentsForm(["5", "8"], invalid),
      );

      expect(state).toEqual({ status: "error", code: "missingPrimary" });
    }

    expect(endpoints.setOwnPlayedInstruments).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("writes the deduped instruments and primary and revalidates the profile page", async () => {
    const state = await profileAction(
      INITIAL,
      instrumentsForm(["5", "8", "5"], "8", "es"),
    );

    expect(endpoints.setOwnPlayedInstruments).toHaveBeenCalledWith({
      playedInstrumentTypeIds: [5, 8],
      primaryPlayedInstrumentTypeId: 8,
    });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/es/dashboard/profile");
    expect(state).toEqual({ status: "success" });
  });

  it("sends a null primary when the form omits the optional primary field", async () => {
    const state = await profileAction(
      INITIAL,
      instrumentsForm(["5"], undefined, "en"),
    );

    expect(endpoints.setOwnPlayedInstruments).toHaveBeenCalledWith({
      playedInstrumentTypeIds: [5],
      primaryPlayedInstrumentTypeId: null,
    });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/en/dashboard/profile");
    expect(state).toEqual({ status: "success" });
  });

  it("maps a refused permission to the translated forbidden code with its detail", async () => {
    endpoints.setOwnPlayedInstruments.mockRejectedValue(
      new ApiError("Access Denied", 403, { detail: "Access Denied" }),
    );

    const state = await profileAction(INITIAL, instrumentsForm(["5"], "5"));

    expect(state).toEqual({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
    });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports an unreachable backend as offline", async () => {
    endpoints.setOwnPlayedInstruments.mockRejectedValue(
      new Error("connection refused"),
    );

    const state = await profileAction(INITIAL, instrumentsForm(["5"], "5"));

    expect(state).toEqual({ status: "error", code: "offline" });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });
});
