"use server";

import { revalidatePath } from "next/cache";
import {
  ownProfile,
  setOwnPrimaryInstrument,
} from "@/lib/api/endpoints/members";
import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";

/**
 * The Server Action behind the primary-instrument editor of the profile page.
 *
 * It never throws for a rejected write: the form state carries a stable code the client translates
 * and the backend message as extra detail. The picked instrument is checked against the ones the
 * member plays before writing, because only their own instruments may become the primary one.
 */

export interface ProfileActionState {
  status: "idle" | "error";
  code?: "missingInstrument" | "notOwnInstrument" | FailureCode | "offline";
  detail?: string;
}

export async function profileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const instrumentId = Number(readField(formData, "playedInstrumentTypeId"));

  if (!Number.isInteger(instrumentId) || instrumentId <= 0) {
    return failure("missingInstrument");
  }

  try {
    const profile = await ownProfile();
    const playsIt = (profile.playedInstruments ?? []).some(
      (instrument) => instrument.id === instrumentId,
    );

    if (!playsIt) return failure("notOwnInstrument");

    await setOwnPrimaryInstrument({ playedInstrumentTypeId: instrumentId });
  } catch (error) {
    if (isApiError(error)) return failure(failureCodeFor(error), error.message);

    console.error(
      "[dashboard] the backend did not answer the primary instrument change",
      error,
    );
    return failure("offline");
  }

  revalidatePath(`/${localeFrom(formData)}/dashboard/profile`);

  return { status: "idle" };
}

function failure(
  code: NonNullable<ProfileActionState["code"]>,
  detail?: string,
): ProfileActionState {
  return { status: "error", code, detail };
}

function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
