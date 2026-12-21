import { apiRequest, type SessionOptions } from "../client";
import type { GroupLeaderRequest, GroupRequest, GroupResponse } from "../types";

/**
 * Groups and their leader.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /groups` (`groups`) — active groups; public so the signup can read them without a session. */
export function groups(
  options: SessionOptions & { authenticated?: boolean } = {},
): Promise<GroupResponse[]> {
  return apiRequest("/groups", options);
}

/** `POST /groups` (`createGroup`) — creates a group. */
export function createGroup(body: GroupRequest): Promise<GroupResponse> {
  return apiRequest("/groups", { method: "POST", body });
}

/** `PUT /groups/{id}` (`updateGroup`) — renames a group or changes its active flag. */
export function updateGroup(
  id: number,
  body: GroupRequest,
): Promise<GroupResponse> {
  return apiRequest(`/groups/${id}`, { method: "PUT", body });
}

/** `DELETE /groups/{id}` (`deactivateGroup`) — deactivates, never deletes. */
export function deactivateGroup(id: number): Promise<GroupResponse> {
  return apiRequest(`/groups/${id}`, { method: "DELETE" });
}

/** `PUT /groups/{id}/leader` (`appointLeader`) — makes a member the leader of the group. */
export function appointLeader(
  id: number,
  body: GroupLeaderRequest,
): Promise<GroupResponse> {
  return apiRequest(`/groups/${id}/leader`, { method: "PUT", body });
}

/** `DELETE /groups/{id}/leader` (`removeLeader`) — leaves the group without a leader. */
export function removeLeader(id: number): Promise<GroupResponse> {
  return apiRequest(`/groups/${id}/leader`, { method: "DELETE" });
}

/** `GET /admin/groups` (`allGroups`) — groups including the deactivated ones. */
export function allGroups(
  options: SessionOptions = {},
): Promise<GroupResponse[]> {
  return apiRequest("/admin/groups", options);
}

/** Every group operation keyed by its `operationId`. */
export const groupsApi = {
  groups,
  createGroup,
  updateGroup,
  deactivateGroup,
  appointLeader,
  removeLeader,
  allGroups,
};
