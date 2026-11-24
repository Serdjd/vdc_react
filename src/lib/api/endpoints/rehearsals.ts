import { apiRequest } from "../client";
import type {
  RehearsalRequestDto,
  RehearsalResponseDto,
  RehearsalUserResponse,
  TakeAttendanceRequestDto,
  UpdateAttendanceRequestDto,
  UserRehearsalResponseDto,
} from "../types";

/**
 * Rehearsal operations.
 *
 * `operationId` values `create`, `list` and `delete` collide with generic names, so the readable
 * exports below carry a noun suffix and `rehearsalsApi` exposes the exact `operationId` keys.
 */

/** `POST /rehearsals` (`create`) — schedules a rehearsal for the given musicians. */
export function createRehearsal(
  body: RehearsalRequestDto,
): Promise<RehearsalResponseDto> {
  return apiRequest("/rehearsals", { method: "POST", body });
}

/** `GET /rehearsals` (`list`) — rehearsals of the current user with their attendance. */
export function listRehearsals(): Promise<UserRehearsalResponseDto[]> {
  return apiRequest("/rehearsals");
}

/** `DELETE /rehearsals/{id}` (`delete`) — cancels and removes a rehearsal. */
export function removeRehearsal(id: number): Promise<string> {
  return apiRequest(`/rehearsals/${id}`, { method: "DELETE" });
}

/**
 * `GET /rehearsals/{id}/users` (`listUsers`) — musicians of a rehearsal.
 *
 * `excluded` inverts the result to the musicians that are not part of it.
 */
export function listUsers(
  id: number,
  excluded = false,
): Promise<RehearsalUserResponse[]> {
  return apiRequest(`/rehearsals/${id}/users`, { query: { excluded } });
}

/** `PUT /rehearsals/add/{id}` (`addUsers`) — adds musicians to a rehearsal. */
export function addUsers(id: number, userIds: number[]): Promise<string> {
  return apiRequest(`/rehearsals/add/${id}`, { method: "PUT", body: userIds });
}

/** `PUT /rehearsals/remove/{id}` (`removeUsers`) — removes musicians from a rehearsal. */
export function removeUsers(id: number, userIds: number[]): Promise<string> {
  return apiRequest(`/rehearsals/remove/${id}`, {
    method: "PUT",
    body: userIds,
  });
}

/** `PUT /rehearsals/users/takeAttendance` (`takeAttendance`) — records who attended. */
export function takeAttendance(
  body: TakeAttendanceRequestDto,
): Promise<string> {
  return apiRequest("/rehearsals/users/takeAttendance", {
    method: "PUT",
    body,
  });
}

/** `PUT /rehearsals/users` (`updateAttendance`) — sets the caller's own attendance. */
export function updateAttendance(
  body: UpdateAttendanceRequestDto,
): Promise<string> {
  return apiRequest("/rehearsals/users", { method: "PUT", body });
}

/** Every rehearsal operation keyed by its `operationId`. */
export const rehearsalsApi = {
  create: createRehearsal,
  list: listRehearsals,
  delete: removeRehearsal,
  listUsers,
  addUsers,
  removeUsers,
  takeAttendance,
  updateAttendance,
};
