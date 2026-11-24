import { apiRequest } from "../client";
import type {
  AuthResponse,
  InvitationRequest,
  LoginUserRequest,
  RefreshTokenRequest,
  RegisterUserRequest,
  User,
  UserProfileResponse,
} from "../types";

/**
 * Auth and identity operations.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `POST /invite` (`invite`) — sends an invitation to the mail of a future member. */
export function invite(
  body: InvitationRequest,
): Promise<Record<string, never>> {
  return apiRequest("/invite", { method: "POST", body, authenticated: false });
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
 * Authenticated calls already rotate the session transparently, so this is only needed when
 * calling the backend outside the client, for example from a custom route handler.
 */
export function refreshToken(body: RefreshTokenRequest): Promise<AuthResponse> {
  return apiRequest("/auth/refresh", {
    method: "POST",
    body,
    authenticated: false,
    allowRefresh: false,
  });
}

/** `GET /users/me` (`authenticatedUser`) — profile of the caller of the current session. */
export function authenticatedUser(): Promise<UserProfileResponse> {
  return apiRequest("/users/me");
}

/** `GET /users/` (`allUsers`) — every user visible to the caller. */
export function allUsers(): Promise<User[]> {
  return apiRequest("/users/");
}

/** Every auth operation keyed by its `operationId`. */
export const authApi = {
  invite,
  register,
  authenticate,
  refreshToken,
  authenticatedUser,
  allUsers,
};
