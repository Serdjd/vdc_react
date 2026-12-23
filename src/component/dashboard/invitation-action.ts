"use server";

import { revalidatePath } from "next/cache";
import { revokeInvitation } from "@/lib/api/endpoints/auth";
import type { FailureCode } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";
import { failure, failureFromError, readField } from "./form-action";

/**
 * The Server Action behind the undo confirmation of the invitations view.
 *
 * It validates the invitation id before talking to the backend and never throws for a rejected
 * undo: a refused invitation keeps its row and shows the backend message as detail. Every result
 * carries the row scope (`revoke:<id>`) when the id is known, so only that invitation paints the
 * confirmation or the error.
 */

export interface InvitationActionState {
  status: "idle" | "error" | "success";
  /** The row the write targeted: `revoke:<id>`. */
  scope?: string;
  code?: "missingId" | "unknown" | FailureCode | "offline";
  detail?: string;
}

export async function invitationAction(
  _previousState: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const rawId = readField(formData, "id");

  if (!rawId) return failure("missingId");

  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) return failure("unknown");

  const scope = `revoke:${id}`;

  try {
    await revokeInvitation(id);
  } catch (error) {
    return {
      ...failureFromError(
        error,
        "[dashboard] the backend did not revoke the invitation",
      ),
      scope,
    };
  }

  revalidatePath(`/${localeFrom(formData)}/dashboard/invitations`);

  return { status: "success", scope };
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
