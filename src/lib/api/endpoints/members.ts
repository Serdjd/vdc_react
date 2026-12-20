import { apiRequest, type SessionOptions } from "../client";
import type {
  MemberPhotoResponse,
  MemberProfileResponse,
  PlayedInstrumentsRequest,
  SelfProfileRequest,
} from "../types";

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

/** `GET /members/{id}/profile` (`memberProfile`) — one member's band profile. */
export function memberProfile(
  id: number,
  options: SessionOptions = {},
): Promise<MemberProfileResponse> {
  return apiRequest(`/members/${id}/profile`, options);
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

/**
 * `PUT /members/me/profile` (`updateOwnProfile`) — updates the member's own name, phone and email.
 */
export function updateOwnProfile(
  body: SelfProfileRequest,
): Promise<MemberProfileResponse> {
  return apiRequest("/members/me/profile", { method: "PUT", body });
}

/**
 * `PUT /members/me/photo` (`uploadOwnPhoto`) — uploads the member's photo as multipart `image`.
 */
export function uploadOwnPhoto(body: FormData): Promise<MemberPhotoResponse> {
  return apiRequest("/members/me/photo", { method: "PUT", body });
}

/** Every member profile operation keyed by its `operationId`. */
export const membersApi = {
  ownProfile,
  memberProfile,
  setOwnPlayedInstruments,
  updateOwnProfile,
  uploadOwnPhoto,
};
