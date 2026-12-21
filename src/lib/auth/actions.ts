"use server";

import { redirect } from "next/navigation";
import {
  authenticate,
  authenticatedUser,
  register,
} from "@/lib/api/endpoints/auth";
import { isApiError } from "@/lib/api/errors";
import type {
  LoginUserRequest,
  RegisterUserRequest,
  UserProfileResponse,
} from "@/lib/api/types";
import { languages } from "@/lib/i18n/setting";
import type { AuthErrorCode, AuthFormState } from "./form-state";
import {
  clearSession,
  getSession,
  saveSession,
  sessionFromAuthResponse,
} from "./session";

/**
 * Server actions behind the login, signup and logout forms.
 *
 * They never throw for a rejected login or a failed signup: the form state carries a stable error
 * code that the client component translates, so the backend message is only extra detail.
 * `redirect` runs outside the `try` block because it works by throwing.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN =
  /^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^\w\d\s:])([^\s]){8,16}$/;

/** A render cannot wait on a backend that accepts the connection and never answers. */
const PROFILE_READ = { mayRotateSession: false, timeoutMs: 2_500 } as const;

/** `POST /auth/login`: stores the session and redirects to the dashboard. */
export async function loginSubmit(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readField(formData, "email");
  const password = readField(formData, "password");

  if (!email || !password) return failure("missingFields");
  if (!EMAIL_PATTERN.test(email)) return failure("invalidEmail");

  const credentials: LoginUserRequest = { email, password };

  try {
    const auth = await authenticate(credentials);
    await saveSession(sessionFromAuthResponse(auth));
  } catch (error) {
    return failure(errorCodeFor(error), describe(error));
  }

  redirect(dashboardPath(formData));
}

/** `POST /auth/signup`: creates the invited account, stores its session and redirects. */
export async function registrySubmit(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readField(formData, "email");
  const password = readField(formData, "password");
  const username = readField(formData, "username");
  const surnames = readField(formData, "surnames");
  const invitationToken = readField(formData, "invitationToken");
  const phone = readField(formData, "phone");
  const sectionId = Number(readField(formData, "groupId"));

  if (
    !email ||
    !password ||
    !username ||
    !surnames ||
    !invitationToken ||
    !phone
  ) {
    return failure("missingFields");
  }
  if (!EMAIL_PATTERN.test(email)) return failure("invalidEmail");
  if (!PASSWORD_PATTERN.test(password)) return failure("invalidPassword");

  const payload: RegisterUserRequest = {
    email,
    password,
    username,
    surnames,
    invitationToken,
    phone,
    playedInstrumentTypeIds: readNumberList(
      formData,
      "playedInstrumentTypeIds",
    ),
  };

  // The section is optional: the backend keeps an existing member's section and otherwise uses
  // the invitation's group first, so only a positive id the form actually chose travels.
  if (Number.isInteger(sectionId) && sectionId > 0) {
    payload.groupId = sectionId;
  }

  try {
    const auth = await register(payload);
    await saveSession(sessionFromAuthResponse(auth));
  } catch (error) {
    return failure(errorCodeFor(error), describe(error));
  }

  redirect(dashboardPath(formData));
}

/** Clears the session and returns to the login screen. */
export async function logoutSubmit(formData: FormData): Promise<void> {
  await clearSession();
  redirect(loginPath(formData));
}

/**
 * Profile of the current session, or `null` when there is no usable one.
 *
 * It runs during a render, so it never rotates the session, and it is bounded by a deadline: a
 * refresh there could not persist the rotated cookies, and a silent backend must not hang the page.
 */
export async function currentUser(): Promise<UserProfileResponse | null> {
  const session = await getSession();

  if (!session) return null;

  try {
    return await authenticatedUser(PROFILE_READ);
  } catch (error) {
    if (isApiError(error) && error.isUnauthorized) return null;
    throw error;
  }
}

function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

function readNumberList(formData: FormData, name: string): number[] {
  const raw = formData
    .getAll(name)
    .flatMap((value) => value.toString().split(","));

  return raw
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0);
}

function failure(code: AuthErrorCode, detail?: string): AuthFormState {
  return { status: "error", code, detail };
}

function describe(error: unknown): string | undefined {
  if (error instanceof Error && error.message) return error.message;
  return undefined;
}

function errorCodeFor(error: unknown): AuthErrorCode {
  if (isApiError(error)) {
    if (error.status === 401 || error.status === 403)
      return "invalidCredentials";
    if (error.status === 409) return "duplicateAccount";
    if (error.status >= 500) return "backendUnavailable";
    return "unknown";
  }

  return "backendUnavailable";
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = formData.get("lng")?.toString() ?? "";
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}

function dashboardPath(formData: FormData): string {
  return `/${localeFrom(formData)}/dashboard`;
}

function loginPath(formData: FormData): string {
  return `/${localeFrom(formData)}/login`;
}
