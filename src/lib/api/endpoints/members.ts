import { apiRequest, type SessionOptions } from "../client";
import type { MemberProfileResponse, PlayedInstrumentsRequest } from "../types";

/**
 * Profile operations of the signed-in member.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /members/me/profile` (`ownProfile`) — the band profile of the current session. */
export function ownProfile(
  options: SessionOptions = {},
): Promise<MemberProfileResponse> {
  return apiRequest("/members/me/profile", options);
}

/**
 * `PUT /members/me/played-instruments` (`setOwnPlayedInstruments`) — replaces the instruments the
 * member plays and picks which of them is the primary one.
 */
export function setOwnPlayedInstruments(
  body: PlayedInstrumentsRequest,
): Promise<MemberProfileResponse> {
  return apiRequest("/members/me/played-instruments", { method: "PUT", body });
}

/** Every member profile operation keyed by its `operationId`. */
export const membersApi = {
  ownProfile,
  setOwnPlayedInstruments,
};
