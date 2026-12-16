import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";

/**
 * The pieces the dashboard Server Actions share.
 *
 * This is a plain module on purpose (no `"use server"`): each action keeps owning its own state
 * shape while a posted field, a rejected write and an unreachable backend are read and classified
 * the same way everywhere.
 */

/** The failure shape a dashboard Server Action reports. */
export interface FailureState<Code extends string> {
  status: "error";
  code: Code;
  detail?: string;
}

/** The trimmed value of one field of a posted form. */
export function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

/** A rejected write: a stable code the client translates plus the backend message as detail. */
export function failure<Code extends string>(
  code: Code,
  detail?: string,
): FailureState<Code> {
  return { status: "error", code, detail };
}

/**
 * Classifies whatever an authenticated write threw: a backend answer keeps its failure code and
 * explanation, anything else is logged and reported as `offline` so the form can ask for a retry.
 */
export function failureFromError(
  error: unknown,
  logMessage: string,
): FailureState<FailureCode | "offline"> {
  if (isApiError(error)) return failure(failureCodeFor(error), error.message);

  console.error(logMessage, error);
  return failure("offline");
}
