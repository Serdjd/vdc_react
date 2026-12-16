import { apiRequest, type SessionOptions } from "../client";
import type { MemberProfileResponse, PrimaryInstrumentRequest } from "../types";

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
 * `PUT /members/me/primary-instrument` (`setOwnPrimaryInstrument`) — picks the instrument the member
 * leads with, among the ones they play.
 */
export function setOwnPrimaryInstrument(
  body: PrimaryInstrumentRequest,
): Promise<MemberProfileResponse> {
  return apiRequest("/members/me/primary-instrument", { method: "PUT", body });
}

/** Every member profile operation keyed by its `operationId`. */
export const membersApi = {
  ownProfile,
  setOwnPrimaryInstrument,
};
