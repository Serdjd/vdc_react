import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({
  uploadOwnPhoto: vi.fn(),
}));

vi.mock("@/lib/api/endpoints/members", () => endpoints);

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock("next/cache", () => cache);

import { photoAction } from "./photo-action";

const INITIAL = { status: "idle" as const };

const UPLOADED = {
  photoPath: "/photos/1.jpg",
  contentType: "image/jpeg",
  size: 3,
};

function photoForm(file: File | null, name = "image", lng = "es"): FormData {
  const form = new FormData();
  if (file) form.set(name, file);
  if (lng) form.set("lng", lng);

  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  endpoints.uploadOwnPhoto.mockResolvedValue(UPLOADED);
});

describe("photoAction", () => {
  it("refuses a submission without a file", async () => {
    const state = await photoAction(INITIAL, photoForm(null));

    expect(state).toEqual({ status: "error", code: "missingPhoto" });
    expect(endpoints.uploadOwnPhoto).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses the empty file an untouched picker submits", async () => {
    const state = await photoAction(
      INITIAL,
      photoForm(new File([], "", { type: "application/octet-stream" })),
    );

    expect(state).toEqual({ status: "error", code: "missingPhoto" });
    expect(endpoints.uploadOwnPhoto).not.toHaveBeenCalled();
  });

  it("refuses a file that is not JPEG, PNG or WebP", async () => {
    const state = await photoAction(
      INITIAL,
      photoForm(new File(["gif"], "avatar.gif", { type: "image/gif" })),
    );

    expect(state).toEqual({ status: "error", code: "invalidPhotoType" });
    expect(endpoints.uploadOwnPhoto).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a file larger than five megabytes", async () => {
    const tooLarge = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      "grande.jpg",
      { type: "image/jpeg" },
    );

    const state = await photoAction(INITIAL, photoForm(tooLarge));

    expect(state).toEqual({ status: "error", code: "photoTooLarge" });
    expect(endpoints.uploadOwnPhoto).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("accepts JPEG, PNG and WebP images and revalidates the profile page", async () => {
    for (const [name, type] of [
      ["avatar.jpg", "image/jpeg"],
      ["avatar.png", "image/png"],
      ["avatar.webp", "image/webp"],
    ]) {
      const file = new File(["abc"], name, { type });

      const state = await photoAction(INITIAL, photoForm(file, "image", "en"));

      expect(state).toEqual({ status: "success" });
      const uploaded = endpoints.uploadOwnPhoto.mock.calls.at(-1)?.[0];
      expect(uploaded).toBeInstanceOf(FormData);
      const sent = (uploaded as FormData).get("image") as File;
      expect(sent.name).toBe(name);
      expect(sent.type).toBe(type);
    }

    expect(endpoints.uploadOwnPhoto).toHaveBeenCalledTimes(3);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/en/dashboard/profile");
  });

  it("maps a rejected upload to its failure code with its detail", async () => {
    endpoints.uploadOwnPhoto.mockRejectedValue(
      new ApiError("La imagen no es válida", 400, {
        detail: "La imagen no es válida",
      }),
    );

    const state = await photoAction(
      INITIAL,
      photoForm(new File(["abc"], "avatar.jpg", { type: "image/jpeg" })),
    );

    expect(state).toEqual({
      status: "error",
      code: "invalid",
      detail: "La imagen no es válida",
    });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports an unreachable backend as offline", async () => {
    endpoints.uploadOwnPhoto.mockRejectedValue(new Error("connection refused"));

    const state = await photoAction(
      INITIAL,
      photoForm(new File(["abc"], "avatar.jpg", { type: "image/jpeg" })),
    );

    expect(state).toEqual({ status: "error", code: "offline" });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });
});
