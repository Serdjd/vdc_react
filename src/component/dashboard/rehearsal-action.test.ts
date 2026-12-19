import { beforeEach, describe, expect, it, vi } from "vitest";

const endpoints = vi.hoisted(() => ({
  addRehearsalMembers: vi.fn(),
  createRehearsal: vi.fn(),
  deleteRehearsal: vi.fn(),
  getRehearsal: vi.fn(),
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

  it("applies the arrivals before the departures", async () => {
    // A refused arrival must leave nobody out of the rehearsal; only a refused departure can.
    const callRemove = () =>
      vi.mocked(endpoints.removeRehearsalMembers).mock.invocationCallOrder[0];
    const callAdd = () =>
      vi.mocked(endpoints.addRehearsalMembers).mock.invocationCallOrder[0];

    await rehearsalAction(INITIAL, convocationForm([11], [22]));

    expect(endpoints.addRehearsalMembers).toHaveBeenCalledWith(7, [11]);
    expect(endpoints.removeRehearsalMembers).toHaveBeenCalledWith(7, [22]);
    expect(callAdd()).toBeLessThan(callRemove());
  });

  it("does not remove anyone when an arrival is refused", async () => {
    endpoints.addRehearsalMembers.mockRejectedValue(new Error("nope"));

    const state = await rehearsalAction(INITIAL, convocationForm([11], [22]));

    expect(endpoints.removeRehearsalMembers).not.toHaveBeenCalled();
    expect(state.status).toBe("error");
    expect(state.applied).toEqual({ added: 0, removed: 0 });
    // The sheet has to show what actually landed, so the failure still revalidates.
    expect(revalidatePath).toHaveBeenCalledWith("/es/dashboard/rehearsals/7");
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

function attendanceForm(stored: string): FormData {
  const form = new FormData();
  form.set("operation", "attendance");
  form.set("lng", "es");
  form.set("id", "7");
  form.append("personId", "1");
  form.set("stored-1", stored);
  return form;
}

describe("rehearsalAction · attendance against a stale sheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    endpoints.takeAttendance.mockResolvedValue(undefined);
  });

  const serverSheet = (attendance: string) => ({
    musicians: [
      { id: 1, name: "Marta Alcaraz", response: "CONFIRMED", attendance },
    ],
  });

  it("refuses to overwrite a mark somebody else recorded", async () => {
    endpoints.getRehearsal.mockResolvedValue(serverSheet("MISSES"));

    const state = await rehearsalAction(INITIAL, attendanceForm("ATTENDED"));

    expect(state.code).toBe("attendanceChanged");
    expect(endpoints.takeAttendance).not.toHaveBeenCalled();
    // A refusal has to leave the screen showing the truth.
    expect(revalidatePath).toHaveBeenCalledWith("/es/dashboard/rehearsals/7");
  });

  it("saves when the sheet is still the one the leader loaded", async () => {
    endpoints.getRehearsal.mockResolvedValue(serverSheet("ATTENDED"));

    const state = await rehearsalAction(INITIAL, attendanceForm("ATTENDED"));

    expect(state.status).toBe("idle");
    expect(state.saved).toBe("attendance");
    expect(endpoints.takeAttendance).toHaveBeenCalledWith(7, [
      { personId: 1, attendance: "ATTENDED" },
    ]);
  });
});

describe("rehearsalAction · saved markers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    endpoints.respondToRehearsal.mockResolvedValue(undefined);
    endpoints.takeAttendance.mockResolvedValue(undefined);
  });

  it("marks a successful answer as saved", async () => {
    const form = new FormData();
    form.set("operation", "respond");
    form.set("lng", "es");
    form.set("id", "7");
    form.set("response", "CONFIRMED");

    const state = await rehearsalAction(INITIAL, form);

    expect(state.status).toBe("idle");
    expect(state.saved).toBe("response");
    expect(endpoints.respondToRehearsal).toHaveBeenCalledWith(7, {
      response: "CONFIRMED",
    });
  });

  it("does not mark other writes as saved", async () => {
    endpoints.addRehearsalMembers.mockResolvedValue(undefined);

    const state = await rehearsalAction(INITIAL, convocationForm([11], []));

    expect(state.status).toBe("idle");
    expect(state.saved).toBeUndefined();
  });
});
