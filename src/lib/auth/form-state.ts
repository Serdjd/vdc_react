/**
 * State shared by the login and signup forms with their server actions.
 *
 * It lives outside the `"use server"` module because that module may only export async functions.
 */

export type AuthErrorCode =
  | "missingFields"
  | "invalidEmail"
  | "invalidPassword"
  | "invalidCredentials"
  | "duplicateAccount"
  | "backendUnavailable"
  | "unknown";

export interface AuthFormState {
  status: "idle" | "error";
  code?: AuthErrorCode;
  detail?: string;
}

export const initialAuthFormState: AuthFormState = { status: "idle" };
