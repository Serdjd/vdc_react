import { apiRequest, type SessionOptions } from "../client";
import type { PersonResponseDto, PersonUpsertRequest } from "../types";

/**
 * People operations.
 *
 * Assigning an item to a member lives with the inventory, because the new contract assigns through
 * `/items/assignments` and no longer through `/people`.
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
export function person(
  id: number,
  options: SessionOptions = {},
): Promise<PersonResponseDto> {
  return apiRequest(`/people/${id}`, options);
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

/** Every people operation keyed by its `operationId`. */
export const peopleApi = {
  people,
  person,
  createPerson,
  updatePerson,
};
