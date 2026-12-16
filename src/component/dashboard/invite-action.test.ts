import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const endpoints = vi.hoisted(() => ({ invite: vi.fn() }));

vi.mock("@/lib/api/endpoints/auth", () => endpoints);

import { inviteAction } from "./invite-action";

const INITIAL = { status: "idle" as const };

function inviteForm(email: string, groupId = "4"): FormData {
  const form = new FormData();
  form.set("email", email);
  form.set("groupId", groupId);
  return form;
}

describe("inviteAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    endpoints.invite.mockResolvedValue({
      token: "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b",
      inviteeMail: "nuevo@ejemplo.com",
      groupId: 4,
      createdBy: "Sergio",
      createdAt: "2026-12-16T10:00:00Z",
      expiresAt: "2026-12-17T10:00:00Z",
    });
  });

  it("sends the trimmed email and the section, and answers the issued invitation", async () => {
    const state = await inviteAction(
      INITIAL,
      inviteForm("  nuevo@ejemplo.com  ", "4"),
    );

    expect(endpoints.invite).toHaveBeenCalledWith({
      inviteeMail: "nuevo@ejemplo.com",
      groupId: 4,
    });
    expect(state).toEqual({
      status: "success",
      inviteeMail: "nuevo@ejemplo.com",
      token: "3f6c2b1a-9d4e-4c7a-9f10-1c2d3e4f5a6b",
    });
  });

  it("refuses a blank email without calling the backend", async () => {
    const state = await inviteAction(INITIAL, inviteForm("   "));

    expect(state.code).toBe("missingEmail");
    expect(endpoints.invite).not.toHaveBeenCalled();
  });

  it("refuses an email that is not an address without calling the backend", async () => {
    const state = await inviteAction(INITIAL, inviteForm("nuevo@ejemplo"));

    expect(state.code).toBe("invalidEmail");
    expect(endpoints.invite).not.toHaveBeenCalled();
  });

  it("refuses a missing section without calling the backend", async () => {
    const state = await inviteAction(
      INITIAL,
      inviteForm("nuevo@ejemplo.com", ""),
    );

    expect(state.code).toBe("missingGroup");
    expect(endpoints.invite).not.toHaveBeenCalled();
  });

  it("maps a refused permission to the translated forbidden code with its detail", async () => {
    endpoints.invite.mockRejectedValue(
      new ApiError("Access Denied", 403, { detail: "Access Denied" }),
    );

    const state = await inviteAction(INITIAL, inviteForm("nuevo@ejemplo.com"));

    expect(state).toEqual({
      status: "error",
      code: "forbidden",
      detail: "Access Denied",
    });
  });

  it("reports an unreachable backend as offline", async () => {
    endpoints.invite.mockRejectedValue(new Error("connection refused"));

    const state = await inviteAction(INITIAL, inviteForm("nuevo@ejemplo.com"));

    expect(state).toEqual({ status: "error", code: "offline" });
  });
});
