import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({
  updateOwnProfile: vi.fn(),
}));

vi.mock("@/lib/api/endpoints/members", () => endpoints);

const auth = vi.hoisted(() => ({
  authenticatedUser: vi.fn(),
}));

vi.mock("@/lib/api/endpoints/auth", () => auth);

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock("next/cache", () => cache);

import { profileDetailsAction } from "./profile-details-action";

const INITIAL = { status: "idle" as const };

const SAVED_PROFILE = {
  id: 1,
  fullName: "Sergio Doblado Muñoz",
  photoPath: null,
  email: "sergio@ejemplo.com",
  section: "Maderas",
  playedInstruments: [],
  attendance: [],
};

function detailsForm(
  fullName: string,
  phone: string,
  email: string,
  lng = "es",
): FormData {
  const form = new FormData();
  form.set("fullName", fullName);
  form.set("phone", phone);
  form.set("email", email);
  if (lng) form.set("lng", lng);

  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  endpoints.updateOwnProfile.mockResolvedValue(SAVED_PROFILE);
  auth.authenticatedUser.mockResolvedValue(undefined);
});

describe("profileDetailsAction", () => {
  it("refuses an empty name without calling the backend", async () => {
    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("   ", "600123456", "sergio@ejemplo.com"),
    );

    expect(state).toEqual({ status: "error", code: "missingName" });
    expect(endpoints.updateOwnProfile).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an empty phone without calling the backend", async () => {
    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "  ", "sergio@ejemplo.com"),
    );

    expect(state).toEqual({ status: "error", code: "missingPhone" });
    expect(endpoints.updateOwnProfile).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a phone longer than twelve characters", async () => {
    const state = await profileDetailsAction(
      INITIAL,
      detailsForm(
        "Sergio Doblado Muñoz",
        "1234567890123",
        "sergio@ejemplo.com",
      ),
    );

    expect(state).toEqual({ status: "error", code: "invalidPhone" });
    expect(endpoints.updateOwnProfile).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("accepts a twelve-character phone", async () => {
    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "123456789012", "sergio@ejemplo.com"),
    );

    expect(endpoints.updateOwnProfile).toHaveBeenCalledWith({
      fullName: "Sergio Doblado Muñoz",
      phone: "123456789012",
      email: "sergio@ejemplo.com",
    });
    expect(state).toEqual({ status: "success" });
  });

  it("refuses an email without a valid format", async () => {
    for (const invalid of ["", "sergio", "sergio@", "sergio@ejemplo"]) {
      const state = await profileDetailsAction(
        INITIAL,
        detailsForm("Sergio Doblado Muñoz", "600123456", invalid),
      );

      expect(state).toEqual({ status: "error", code: "invalidEmail" });
    }

    expect(endpoints.updateOwnProfile).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("writes the trimmed personal details and revalidates the profile page", async () => {
    const state = await profileDetailsAction(
      INITIAL,
      detailsForm(
        "  Sergio Doblado Muñoz  ",
        " 600123456 ",
        " sergio@ejemplo.com ",
        "en",
      ),
    );

    expect(endpoints.updateOwnProfile).toHaveBeenCalledWith({
      fullName: "Sergio Doblado Muñoz",
      phone: "600123456",
      email: "sergio@ejemplo.com",
    });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/en/dashboard/profile");
    expect(state).toEqual({ status: "success" });
  });

  it("maps a validation rejection to the invalid code with its detail", async () => {
    endpoints.updateOwnProfile.mockRejectedValue(
      new ApiError("El correo ya está en uso", 400, {
        detail: "El correo ya está en uso",
      }),
    );

    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "600123456", "otro@ejemplo.com"),
    );

    expect(state).toEqual({
      status: "error",
      code: "invalid",
      detail: "El correo ya está en uso",
    });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("rotates the session after saving and before revalidating the profile page", async () => {
    const order: string[] = [];
    endpoints.updateOwnProfile.mockImplementation(async () => {
      order.push("update");
      return SAVED_PROFILE;
    });
    auth.authenticatedUser.mockImplementation(async () => {
      order.push("rotate");
    });
    cache.revalidatePath.mockImplementation(() => {
      order.push("revalidate");
    });

    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "600123456", "nuevo@ejemplo.com"),
    );

    expect(state).toEqual({ status: "success" });
    expect(auth.authenticatedUser).toHaveBeenCalledTimes(1);
    expect(order).toEqual(["update", "rotate", "revalidate"]);
  });

  it("keeps the save successful when the session cannot be rotated", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    auth.authenticatedUser.mockRejectedValue(new Error("refresh refused"));

    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "600123456", "nuevo@ejemplo.com"),
    );

    expect(state).toEqual({ status: "success" });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/es/dashboard/profile");
    expect(log).toHaveBeenCalled();
  });

  it("does not rotate the session when the profile write is rejected", async () => {
    endpoints.updateOwnProfile.mockRejectedValue(
      new ApiError("El correo ya está en uso", 400, {
        detail: "El correo ya está en uso",
      }),
    );

    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "600123456", "otro@ejemplo.com"),
    );

    expect(state).toEqual({
      status: "error",
      code: "invalid",
      detail: "El correo ya está en uso",
    });
    expect(auth.authenticatedUser).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports an unreachable backend as offline", async () => {
    endpoints.updateOwnProfile.mockRejectedValue(
      new Error("connection refused"),
    );

    const state = await profileDetailsAction(
      INITIAL,
      detailsForm("Sergio Doblado Muñoz", "600123456", "sergio@ejemplo.com"),
    );

    expect(state).toEqual({ status: "error", code: "offline" });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });
});
