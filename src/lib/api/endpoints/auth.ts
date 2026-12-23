import { apiRequest, type SessionOptions } from "../client";
import type {
  AuthResponse,
  InvitationRequest,
  InvitationResponse,
  InvitationSummaryResponse,
  LoginUserRequest,
  RegisterUserRequest,
  UserProfileResponse,
} from "../types";

/**
 * Auth and identity operations.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/**
 * `POST /invite` (`invite`) — issues an invitation for a section and returns its token.
 *
 * It needs the session: the backend allows only ADMIN and GROUP_LEADER, so the request travels
 * with the access token like every other authenticated write.
 */
export function invite(body: InvitationRequest): Promise<InvitationResponse> {
  return apiRequest("/invite", { method: "POST", body });
}

/**
 * `GET /invites` (`listInvitations`) — every invitation with its derived status, newest first.
 *
 * ADMIN and GROUP_LEADER only. It accepts the session options of a render: the invitations page
 * reads it while rendering and must not rotate the session.
 */
export function listInvitations(
  options: SessionOptions = {},
): Promise<InvitationSummaryResponse[]> {
  return apiRequest("/invites", options);
}

/**
 * `DELETE /invites/{id}` (`revokeInvitation`) — undoes an invitation that was not accepted.
 *
 * The backend answers the revoked summary; an accepted or already revoked invitation is rejected
 * with 400, an unknown one with 404 and a musician with 403.
 */
export function revokeInvitation(
  id: number,
): Promise<InvitationSummaryResponse> {
  return apiRequest(`/invites/${id}`, { method: "DELETE" });
}

/** `POST /auth/signup` (`register`) — creates the invited account and returns its session. */
export function register(body: RegisterUserRequest): Promise<AuthResponse> {
  return apiRequest("/auth/signup", {
    method: "POST",
    body,
    authenticated: false,
  });
}

/** `POST /auth/login` (`authenticate`) — exchanges credentials for a session. */
export function authenticate(body: LoginUserRequest): Promise<AuthResponse> {
  return apiRequest("/auth/login", {
    method: "POST",
    body,
    authenticated: false,
    allowRefresh: false,
  });
}

/**
 * `POST /auth/refresh` (`refreshToken`) — exchanges a refresh token for a new session.
 *
 * The client owns this operation: `exchangeSession` in `@/lib/auth/rotation` is the single caller,
 * and authenticated calls rotate the session transparently. It is not exported as a standalone
 * function so nothing can bypass the persistence step and leave the browser with a rotated refresh
 * token that never reached it.
 */

/**
 * `GET /users/me` (`authenticatedUser`) — profile of the caller of the current session.
 *
 * `mayRotateSession: false` is for callers that run during a render, where a rotated session
 * could not be persisted.
 */
export function authenticatedUser(
  options: SessionOptions = {},
): Promise<UserProfileResponse> {
  return apiRequest("/users/me", options);
}

/**
 * `GET /users/` (`allUsers`) — every user visible to the caller.
 *
 * The settings page reads it during a render, so it accepts the session options every render-safe
 * reader takes.
 */
export function allUsers(
  options: SessionOptions = {},
): Promise<UserProfileResponse[]> {
  return apiRequest("/users/", options);
}

/** Every auth operation keyed by its `operationId`. */
export const authApi = {
  invite,
  listInvitations,
  revokeInvitation,
  register,
  authenticate,
  authenticatedUser,
  allUsers,
};
