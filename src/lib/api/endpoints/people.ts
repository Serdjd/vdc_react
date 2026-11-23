import { apiRequest, type SessionOptions } from "../client";
import type {
  AssignmentResponse,
  PersonItemAssignmentRequest,
  PersonResponseDto,
  PersonUpsertRequest,
} from "../types";

/**
 * People and their instrument or uniform assignments.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /people` (`people`) — every member of the organization. */
export function people(
  options: SessionOptions = {},
): Promise<PersonResponseDto[]> {
  return apiRequest("/people", options);
}

/** `GET /people/{id}` (`person`) — one member. */
export function person(id: number): Promise<PersonResponseDto> {
  return apiRequest(`/people/${id}`);
}

/** `POST /people` (`createPerson`) — registers a member who does not have an account. */
export function createPerson(
  body: PersonUpsertRequest,
): Promise<PersonResponseDto> {
  return apiRequest("/people", { method: "POST", body });
}

/** `PUT /people/{id}` (`updatePerson`) — updates a member profile. */
export function updatePerson(
  id: number,
  body: PersonUpsertRequest,
): Promise<PersonResponseDto> {
  return apiRequest(`/people/${id}`, { method: "PUT", body });
}

/** `PUT /people/instruments` (`assignInstrument`) — lends an instrument to a member. */
export function assignInstrument(
  body: PersonItemAssignmentRequest,
): Promise<AssignmentResponse> {
  return apiRequest("/people/instruments", { method: "PUT", body });
}

/** `PUT /people/instruments/{personId}/{itemId}/return` (`returnInstrument`) — takes it back. */
export function returnInstrument(
  personId: number,
  itemId: number,
): Promise<AssignmentResponse> {
  return apiRequest(`/people/instruments/${personId}/${itemId}/return`, {
    method: "PUT",
  });
}

/** `PUT /people/uniforms` (`assignUniform`) — hands a uniform to a member. */
export function assignUniform(
  body: PersonItemAssignmentRequest,
): Promise<AssignmentResponse> {
  return apiRequest("/people/uniforms", { method: "PUT", body });
}

/** `PUT /people/uniforms/{personId}/{itemId}/return` (`returnUniform`) — takes it back. */
export function returnUniform(
  personId: number,
  itemId: number,
): Promise<AssignmentResponse> {
  return apiRequest(`/people/uniforms/${personId}/${itemId}/return`, {
    method: "PUT",
  });
}

/** Every people operation keyed by its `operationId`. */
export const peopleApi = {
  people,
  person,
  createPerson,
  updatePerson,
  assignInstrument,
  returnInstrument,
  assignUniform,
  returnUniform,
};
