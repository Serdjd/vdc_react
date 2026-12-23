import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({ revokeInvitation: vi.fn() }));
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/api/endpoints/auth", () => endpoints);
vi.mock("next/cache", () => cache);

import { invitationAction } from "./invitation-action";

const INITIAL = { status: "idle" as const };

function revokeForm(id?: string, lng = "es"): FormData {
  const form = new FormData();

  if (id !== undefined) form.set("id", id);
  form.set("lng", lng);

  return form;
}

describe("invitationAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    endpoints.revokeInvitation.mockResolvedValue({
      id: 7,
      token: "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b",
      inviteeMail: "nuevo@ejemplo.com",
      groupId: 4,
      groupName: "Metales",
      createdBy: "Sergio",
      createdAt: "2026-12-16T10:00:00Z",
      expiresAt: "2026-12-17T10:00:00Z",
      acceptedAt: null,
      revokedAt: "2026-12-16T12:00:00Z",
      status: "REVOKED",
    });
  });

  it("revokes the invitation and revalidates the invitations page", async () => {
    const state = await invitationAction(INITIAL, revokeForm("7"));

    expect(endpoints.revokeInvitation).toHaveBeenCalledWith(7);
    expect(cache.revalidatePath).toHaveBeenCalledWith(
      "/es/dashboard/invitations",
    );
    expect(state).toEqual({ status: "success", scope: "revoke:7" });
  });

  it("uses the locale of the form when revalidating", async () => {
    await invitationAction(INITIAL, revokeForm("7", "en"));

    expect(cache.revalidatePath).toHaveBeenCalledWith(
      "/en/dashboard/invitations",
    );
  });

  it("refuses a missing id without calling the backend", async () => {
    const state = await invitationAction(INITIAL, revokeForm());

    expect(state).toEqual({ status: "error", code: "missingId" });
    expect(endpoints.revokeInvitation).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an id that is not a positive integer without calling the backend", async () => {
    for (const invalid of ["abc", "0", "-1"]) {
      const state = await invitationAction(INITIAL, revokeForm(invalid));

      expect(state).toEqual({ status: "error", code: "unknown" });
    }

    expect(endpoints.revokeInvitation).not.toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("maps a rejected undo to the invalid code with the backend detail and keeps the row scope", async () => {
    endpoints.revokeInvitation.mockRejectedValue(
      new ApiError("La invitación ya fue aceptada.", 400, {
        detail: "La invitación ya fue aceptada.",
      }),
    );

    const state = await invitationAction(INITIAL, revokeForm("7"));

    expect(state).toEqual({
      status: "error",
      code: "invalid",
      detail: "La invitación ya fue aceptada.",
      scope: "revoke:7",
    });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("maps a refused permission to the forbidden code with the backend detail and keeps the row scope", async () => {
    endpoints.revokeInvitation.mockRejectedValue(
      new ApiError("Access Denied", 403, { detail: "Access Denied" }),
    );

    const state = await invitationAction(INITIAL, revokeForm("7"));

    expect(state).toEqual({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
      scope: "revoke:7",
    });
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports an unreachable backend as offline for the row", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    endpoints.revokeInvitation.mockRejectedValue(
      new Error("connection refused"),
    );

    const state = await invitationAction(INITIAL, revokeForm("7"));

    expect(state).toEqual({
      status: "error",
      code: "offline",
      scope: "revoke:7",
    });
    expect(log).toHaveBeenCalled();
    expect(cache.revalidatePath).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
