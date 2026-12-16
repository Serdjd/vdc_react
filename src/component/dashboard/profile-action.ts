"use server";

import { revalidatePath } from "next/cache";
import {
  ownProfile,
  setOwnPrimaryInstrument,
} from "@/lib/api/endpoints/members";
import type { FailureCode } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";
import { failure, failureFromError, readField } from "./form-action";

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
    return failureFromError(
      error,
      "[dashboard] the backend did not answer the primary instrument change",
    );
  }

  revalidatePath(`/${localeFrom(formData)}/dashboard/profile`);

  return { status: "idle" };
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
