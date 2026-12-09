import { apiRequest, type SessionOptions } from "../client";
import type {
  AttendanceMarkRequestDto,
  AttendanceResponseRequestDto,
  PersonRehearsalResponseDto,
  RehearsalLocationRequestDto,
  RehearsalLocationResponse,
  RehearsalMember,
  RehearsalRequestDto,
  RehearsalResponseDto,
  RehearsalStateRequestDto,
  RehearsalUpdateResponseDto,
} from "../types";

/**
 * Rehearsal operations.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`, which carries the noun
 * suffix that keeps the rehearsal operations apart from the item ones.
 *
 * A rehearsal is convoked by group, never by a hand-picked list of people: `createRehearsal` and
 * `updateRehearsal` take `groupIds`, and membership (`addRehearsalMembers`,
 * `removeRehearsalMembers`, `listRehearsalMembers`) is expressed as persons of that rehearsal.
 * Attendance and the musician's own answer always name their rehearsal in the path, and each one
 * writes only its own field: `respondToRehearsal` sends `{response}` and `takeAttendance` sends
 * `{personId, attendance}`, so a mark never erases an answer.
 *
 * Three wire shapes are not what the previous contract had: `date` is ISO-8601 text and `duration`
 * is `HH:mm:ss` text (both plain strings), the venue is `locationId` pointing at the rehearsal
 * location catalog below, and `RehearsalResponseDto.location` resolves to that catalog's entry
 * (`{id, name, point, active}`), which stays separate from the item `Location` catalog.
 *
 * The readers accept the session options of a render: a page that lists rehearsals must not rotate
 * the session while it renders.
 */

/** `POST /rehearsals` (`createRehearsal`) — schedules a rehearsal for the given groups. */
export function createRehearsal(
  body: RehearsalRequestDto,
): Promise<RehearsalResponseDto> {
  return apiRequest("/rehearsals", { method: "POST", body });
}

/**
 * `GET /rehearsals` (`listRehearsals`) — the rehearsals of the session, ordered by date.
 *
 * The contract fixes the scope: `ADMIN` and `GROUP_LEADER` receive **every** rehearsal, `MUSICIAN`
 * only their own. Each row carries the caller's own two acts (`response`, `attendance`), which are
 * `null` when the caller has no person row in that rehearsal — an organizer reading one they were
 * not convoked to — plus `convoked`, `marked` and `attendanceRecorded`, so the month is drawn with
 * this one read and no per-rehearsal detail fan-out.
 */
export function listRehearsals(
  options: SessionOptions = {},
): Promise<PersonRehearsalResponseDto[]> {
  return apiRequest("/rehearsals", options);
}

/**
 * `GET /rehearsals/{id}` (`getRehearsal`) — one rehearsal in full.
 *
 * `musicians[]` holds **every** convoked person with their attendance, not only the caller's, which
 * is what the attendance sheet reads.
 */
export function getRehearsal(
  id: number,
  options: SessionOptions = {},
): Promise<RehearsalResponseDto> {
  return apiRequest(`/rehearsals/${id}`, options);
}

/**
 * `PUT /rehearsals/{id}` (`updateRehearsal`) — replaces the whole rehearsal.
 *
 * The convocation it leaves behind is exactly the union of the groups it names, and the answer
 * recounts who stayed, who left and who was invited, so the edit screen can report it.
 */
export function updateRehearsal(
  id: number,
  body: RehearsalRequestDto,
): Promise<RehearsalUpdateResponseDto> {
  return apiRequest(`/rehearsals/${id}`, { method: "PUT", body });
}

/** `PUT /rehearsals/{id}/state` (`updateRehearsalState`) — moves the rehearsal between its states. */
export function updateRehearsalState(
  id: number,
  body: RehearsalStateRequestDto,
): Promise<RehearsalResponseDto> {
  return apiRequest(`/rehearsals/${id}/state`, { method: "PUT", body });
}

/** `DELETE /rehearsals/{id}` (`deleteRehearsal`) — cancels and removes a rehearsal. */
export function deleteRehearsal(id: number): Promise<string> {
  return apiRequest(`/rehearsals/${id}`, { method: "DELETE" });
}

/**
 * `GET /rehearsals/{id}/members` (`listRehearsalMembers`) — the persons of a rehearsal.
 *
 * `excluded` inverts the result to the persons that are not part of it, which is the list the
 * question of whom to convoke is answered from; that inverted list carries only `{id, name}`,
 * while the included one also carries the attendance of each person.
 */
export function listRehearsalMembers(
  id: number,
  excluded = false,
  options: SessionOptions = {},
): Promise<RehearsalMember[]> {
  return apiRequest(`/rehearsals/${id}/members`, {
    ...options,
    query: { excluded },
  });
}

/** `PUT /rehearsals/add/{id}` (`addRehearsalMembers`) — convokes the given persons. */
export function addRehearsalMembers(
  id: number,
  personIds: number[],
): Promise<string> {
  return apiRequest(`/rehearsals/add/${id}`, {
    method: "PUT",
    body: personIds,
  });
}

/** `PUT /rehearsals/remove/{id}` (`removeRehearsalMembers`) — takes the given persons out of it. */
export function removeRehearsalMembers(
  id: number,
  personIds: number[],
): Promise<string> {
  return apiRequest(`/rehearsals/remove/${id}`, {
    method: "PUT",
    body: personIds,
  });
}

/**
 * `PUT /rehearsals/{id}/attendance` (`takeAttendance`) — records who attended.
 *
 * One mark per person and the whole list replaces the recorded attendance of that rehearsal, so a
 * row nobody touched travels as `PENDING` instead of being left out.
 */
export function takeAttendance(
  id: number,
  body: AttendanceMarkRequestDto[],
): Promise<string> {
  return apiRequest(`/rehearsals/${id}/attendance`, { method: "PUT", body });
}

/**
 * `PUT /rehearsals/{id}/response` (`respondToRehearsal`) — the caller's own answer to the convocation.
 *
 * The body names the answer alone. The leader's mark is a different field, so answering neither
 * reads nor writes it.
 */
export function respondToRehearsal(
  id: number,
  body: AttendanceResponseRequestDto,
): Promise<string> {
  return apiRequest(`/rehearsals/${id}/response`, { method: "PUT", body });
}

/**
 * `GET /rehearsal-locations` (`listRehearsalLocations`) — the venues a rehearsal can be held at.
 *
 * This catalog belongs to rehearsals and carries its own coordinates; it is not the item
 * `Location` catalog of `./catalogs.ts`.
 */
export function listRehearsalLocations(
  options: SessionOptions = {},
): Promise<RehearsalLocationResponse[]> {
  return apiRequest("/rehearsal-locations", options);
}

/**
 * `POST /rehearsal-locations` (`createRehearsalLocation`) — adds a venue to the catalog.
 *
 * The body is the name, an optional `active` and the point `{x, y}` — longitude then latitude — or
 * `null` for a venue with no coordinates. Nothing else travels.
 */
export function createRehearsalLocation(
  body: RehearsalLocationRequestDto,
): Promise<RehearsalLocationResponse> {
  return apiRequest("/rehearsal-locations", { method: "POST", body });
}

/** `PUT /rehearsal-locations/{id}` (`updateRehearsalLocation`) — renames a venue or moves its point. */
export function updateRehearsalLocation(
  id: number,
  body: RehearsalLocationRequestDto,
): Promise<RehearsalLocationResponse> {
  return apiRequest(`/rehearsal-locations/${id}`, { method: "PUT", body });
}

/** Every rehearsal operation keyed by its `operationId`. */
export const rehearsalsApi = {
  createRehearsal,
  listRehearsals,
  getRehearsal,
  updateRehearsal,
  updateRehearsalState,
  deleteRehearsal,
  listRehearsalMembers,
  addRehearsalMembers,
  removeRehearsalMembers,
  takeAttendance,
  respondToRehearsal,
};

/** Every rehearsal-location catalog operation keyed by its `operationId`. */
export const rehearsalLocationsApi = {
  listRehearsalLocations,
  createRehearsalLocation,
  updateRehearsalLocation,
};
