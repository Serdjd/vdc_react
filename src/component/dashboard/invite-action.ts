"use server";

import { invite } from "@/lib/api/endpoints/auth";
import type { FailureCode } from "@/lib/api/errors";
import { failure, failureFromError, readField } from "./form-action";

/**
 * The Server Action behind the invite form of the Members page.
 *
 * It never throws for a rejected invitation: the form state carries a stable code the client
 * translates and the backend message as extra detail. On success it returns the issued token so
 * the panel can show the registration link the email points to.
 */

export interface InviteActionState {
  status: "idle" | "error" | "success";
  code?:
    | "missingEmail"
    | "invalidEmail"
    | "missingGroup"
    | "unknown"
    | FailureCode
    | "offline";
  detail?: string;
  inviteeMail?: string;
  token?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function inviteAction(
  _previousState: InviteActionState,
  formData: FormData,
): Promise<InviteActionState> {
  const email = readField(formData, "email");

  if (!email) return failure("missingEmail");
  if (!EMAIL_PATTERN.test(email)) return failure("invalidEmail");

  const groupId = Number(readField(formData, "groupId"));

  if (!Number.isInteger(groupId) || groupId <= 0) {
    return failure("missingGroup");
  }

  try {
    const created = await invite({ inviteeMail: email, groupId });

    return {
      status: "success",
      inviteeMail: created.inviteeMail,
      token: created.token,
    };
  } catch (error) {
    return failureFromError(
      error,
      "[dashboard] the backend did not answer the invitation",
    );
  }
}
