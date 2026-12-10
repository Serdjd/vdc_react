import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RehearsalRequestDto } from "../types";
import { rehearsalLocationsApi, rehearsalsApi } from "./rehearsals";

/**
 * The rehearsal wrappers are pinned here because they have no caller yet: a path that drifts from
 * `docs/api/auth-openapi.yaml` would otherwise stay silent until the first screen uses one.
 *
 * The maps are keyed by `operationId`, so a renamed operation that the map missed fails to compile
 * here before it fails at the first call.
 */

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("../client", () => ({ apiRequest }));

/** What a page passes to a read that runs during a render. */
const renderRead = { mayRotateSession: false, timeoutMs: 2_000 };

beforeEach(() => {
  apiRequest.mockResolvedValue(undefined);
});

describe("rehearsalsApi", () => {
  it("schedules a rehearsal over POST /rehearsals with the request body", async () => {
    const body = {
      title: "Ensayo general",
      comment: "",
      // The contract types both as plain text: an ISO-8601 instant with its `Z`, and `HH:mm:ss`.
      date: "2026-12-08T20:00:00Z",
      duration: "01:30:00",
      // The venue is a row of the rehearsal location catalog, not a bare point.
      locationId: 4,
      groupIds: [3],
    } satisfies RehearsalRequestDto;

    await rehearsalsApi.createRehearsal(body);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals", {
      method: "POST",
      body,
    });
  });

  it("lists the caller's rehearsals over GET /rehearsals", async () => {
    await rehearsalsApi.listRehearsals();

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals", {});
  });

  it("reads one rehearsal, with every convoked person, over GET /rehearsals/{id}", async () => {
    await rehearsalsApi.getRehearsal(7, renderRead);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7", renderRead);
  });

  it("replaces a rehearsal over PUT /rehearsals/{id} and returns the convocation recount", async () => {
    const body = {
      title: "Ensayo general",
      comment: "Cambio de hora",
      date: "2026-12-09T19:00:00Z",
      duration: "02:00:00",
      locationId: null,
      groupIds: [3, 5],
    } satisfies RehearsalRequestDto;

    await rehearsalsApi.updateRehearsal(7, body);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7", {
      method: "PUT",
      body,
    });
  });

  it("moves the state of a rehearsal over PUT /rehearsals/{id}/state", async () => {
    const body = { state: "IN_PROGRESS" as const };

    await rehearsalsApi.updateRehearsalState(7, body);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/state", {
      method: "PUT",
      body,
    });
  });

  it("deletes a rehearsal over DELETE /rehearsals/{id}", async () => {
    await rehearsalsApi.deleteRehearsal(7);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7", {
      method: "DELETE",
    });
  });

  it("reads the members of a rehearsal, not the excluded ones by default", async () => {
    await rehearsalsApi.listRehearsalMembers(7);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/members", {
      query: { excluded: false },
    });
  });

  it("can ask for the persons left out of a rehearsal", async () => {
    await rehearsalsApi.listRehearsalMembers(7, true, renderRead);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/members", {
      ...renderRead,
      query: { excluded: true },
    });
  });

  it("convokes persons over PUT /rehearsals/add/{id}", async () => {
    await rehearsalsApi.addRehearsalMembers(7, [1, 2]);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/add/7", {
      method: "PUT",
      body: [1, 2],
    });
  });

  it("removes persons over PUT /rehearsals/remove/{id}", async () => {
    await rehearsalsApi.removeRehearsalMembers(7, [1, 2]);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/remove/7", {
      method: "PUT",
      body: [1, 2],
    });
  });

  it("records attendance for a named rehearsal", async () => {
    const marks = [{ personId: 1, attendance: "ATTENDED" as const }];

    await rehearsalsApi.takeAttendance(7, marks);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/attendance", {
      method: "PUT",
      body: marks,
    });
  });

  it("carries PENDING for a row nobody marked, all in one full list", async () => {
    const marks = [
      { personId: 1, attendance: "ATTENDED" as const },
      { personId: 2, attendance: "PENDING" as const },
    ];

    await rehearsalsApi.takeAttendance(7, marks);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/attendance", {
      method: "PUT",
      body: marks,
    });
  });

  it("answers the convocation of a named rehearsal with the response alone", async () => {
    const answer = { response: "CONFIRMED" as const };

    await rehearsalsApi.respondToRehearsal(7, answer);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsals/7/response", {
      method: "PUT",
      body: answer,
    });
  });
});

describe("rehearsalLocationsApi", () => {
  it("lists the rehearsal venues over GET /rehearsal-locations", async () => {
    await rehearsalLocationsApi.listRehearsalLocations(renderRead);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsal-locations", renderRead);
  });

  it("adds a venue over POST /rehearsal-locations with its point", async () => {
    const body = {
      name: "Local de la banda",
      point: { x: 43.3623, y: -8.4115 },
      active: true,
    };

    await rehearsalLocationsApi.createRehearsalLocation(body);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsal-locations", {
      method: "POST",
      body,
    });
  });

  it("renames a venue over PUT /rehearsal-locations/{id}", async () => {
    const body = { name: "Local nuevo", point: null, active: false };

    await rehearsalLocationsApi.updateRehearsalLocation(4, body);

    expect(apiRequest).toHaveBeenCalledWith("/rehearsal-locations/4", {
      method: "PUT",
      body,
    });
  });
});
