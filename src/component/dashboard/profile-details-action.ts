"use server";

import { revalidatePath } from "next/cache";
import { authenticatedUser } from "@/lib/api/endpoints/auth";
import { updateOwnProfile } from "@/lib/api/endpoints/members";
import type { FailureCode } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";
import { failure, failureFromError, readField } from "./form-action";

/**
 * The Server Action behind the personal-details editor of the profile page.
 *
 * It never throws for a rejected write: the form state carries a stable code the client translates
 * and the backend message as extra detail. The posted fields are validated before the write, and a
 * successful save answers with `success` so the editor confirms it with the shared status line.
 */

export interface ProfileDetailsActionState {
  status: "idle" | "error" | "success";
  code?:
    | "missingName"
    | "missingPhone"
    | "invalidPhone"
    | "invalidEmail"
    | FailureCode
    | "offline";
  detail?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function profileDetailsAction(
  _previousState: ProfileDetailsActionState,
  formData: FormData,
): Promise<ProfileDetailsActionState> {
  const fullName = readField(formData, "fullName");

  if (!fullName) return failure("missingName");

  const phone = readField(formData, "phone");

  if (!phone) return failure("missingPhone");
  if (phone.length > 12) return failure("invalidPhone");

  const email = readField(formData, "email");

  if (!EMAIL_PATTERN.test(email)) return failure("invalidEmail");

  try {
    await updateOwnProfile({ fullName, phone, email });
  } catch (error) {
    return failureFromError(
      error,
      "[dashboard] the backend did not answer the profile details change",
    );
  }

  // The JWT subject is the email, so the token still in the cookies names the old account. Rotate
  // inside the action, where cookie writes are allowed, before the next render reads the profile.
  let rotated = false;
  try {
    await authenticatedUser();
    rotated = true;
  } catch (error) {
    console.error(
      "[dashboard] could not rotate the session after changing the profile",
      error,
    );
  }

  // A stale token still names the old email: revalidating would render the profile unavailable.
  if (rotated) revalidatePath(`/${localeFrom(formData)}/dashboard/profile`);

  return { status: "success" };
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
