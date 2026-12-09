import { beforeEach, describe, expect, it, vi } from "vitest";

const endpoints = vi.hoisted(() => ({
  addRehearsalMembers: vi.fn(),
  createRehearsal: vi.fn(),
  deleteRehearsal: vi.fn(),
  removeRehearsalMembers: vi.fn(),
  respondToRehearsal: vi.fn(),
  takeAttendance: vi.fn(),
  updateRehearsal: vi.fn(),
  updateRehearsalState: vi.fn(),
}));

const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/api/endpoints/rehearsals", () => endpoints);

import { rehearsalAction } from "./rehearsal-action";

const INITIAL = { status: "idle" as const };

function convocationForm(add: number[], remove: number[]): FormData {
  const form = new FormData();
  form.set("operation", "convocation");
  form.set("lng", "es");
  form.set("id", "7");
  for (const id of add) form.append("addPersonId", String(id));
  for (const id of remove) form.append("removePersonId", String(id));
  return form;
}

describe("rehearsalAction · convocation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    endpoints.addRehearsalMembers.mockResolvedValue(undefined);
    endpoints.removeRehearsalMembers.mockResolvedValue(undefined);
  });

  it("applies the departures before the arrivals", async () => {
    const call = () =>
      vi.mocked(endpoints.removeRehearsalMembers).mock.invocationCallOrder[0];
    const callAdd = () =>
      vi.mocked(endpoints.addRehearsalMembers).mock.invocationCallOrder[0];

    await rehearsalAction(INITIAL, convocationForm([11], [22]));

    expect(endpoints.removeRehearsalMembers).toHaveBeenCalledWith(7, [22]);
    expect(endpoints.addRehearsalMembers).toHaveBeenCalledWith(7, [11]);
    expect(call()).toBeLessThan(callAdd());
  });

  it("does not add anyone when a departure is refused", async () => {
    endpoints.removeRehearsalMembers.mockRejectedValue(new Error("nope"));

    const state = await rehearsalAction(INITIAL, convocationForm([11], [22]));

    expect(endpoints.addRehearsalMembers).not.toHaveBeenCalled();
    expect(state.status).toBe("error");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a write that changes nothing", async () => {
    const state = await rehearsalAction(INITIAL, convocationForm([], []));

    expect(state.code).toBe("missingPersons");
    expect(endpoints.removeRehearsalMembers).not.toHaveBeenCalled();
    expect(endpoints.addRehearsalMembers).not.toHaveBeenCalled();
  });

  it("revalidates both rehearsals routes and reports the applied delta", async () => {
    const state = await rehearsalAction(
      INITIAL,
      convocationForm([11, 12], [22]),
    );

    expect(revalidatePath).toHaveBeenCalledWith("/es/dashboard/rehearsals");
    expect(revalidatePath).toHaveBeenCalledWith("/es/dashboard/rehearsals/7");
    expect(state.status).toBe("idle");
    expect(state.rehearsalId).toBe(7);
    expect(state.applied).toEqual({ added: 2, removed: 1 });
  });

  it("needs the rehearsal id", async () => {
    const form = convocationForm([11], []);
    form.delete("id");

    const state = await rehearsalAction(INITIAL, form);

    expect(state.code).toBe("missingId");
    expect(endpoints.addRehearsalMembers).not.toHaveBeenCalled();
  });
});
