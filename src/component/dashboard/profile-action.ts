"use server";

import { revalidatePath } from "next/cache";
import { setOwnPlayedInstruments } from "@/lib/api/endpoints/members";
import type { FailureCode } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";
import { failure, failureFromError, readField } from "./form-action";

/**
 * The Server Action behind the played-instruments editor of the profile page.
 *
 * It never throws for a rejected write: the form state carries a stable code the client translates
 * and the backend message as extra detail. The posted ids are validated before the write, because
 * the backend rejects an empty set or an id it cannot read. A successful save answers with
 * `success`, so the editor confirms it with the shared status line.
 */

export interface ProfileActionState {
  status: "idle" | "error" | "success";
  code?:
    | "missingInstruments"
    | "invalidInstrument"
    | "missingPrimary"
    | "invalidPrimary"
    | FailureCode
    | "offline";
  detail?: string;
}

export async function profileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const rawIds = formData
    .getAll("playedInstrumentTypeIds")
    .map((value) => value.toString().trim())
    .filter((value) => value !== "");

  if (rawIds.length === 0) return failure("missingInstruments");

  const playedInstrumentTypeIds: number[] = [];

  for (const raw of rawIds) {
    const id = Number(raw);

    if (!Number.isInteger(id) || id <= 0) {
      return failure("invalidInstrument");
    }
    if (!playedInstrumentTypeIds.includes(id)) {
      playedInstrumentTypeIds.push(id);
    }
  }

  let primaryPlayedInstrumentTypeId: number | null = null;
  const primaryField = formData.get("primaryPlayedInstrumentTypeId");

  if (primaryField !== null) {
    const rawPrimary = primaryField.toString().trim();
    const primary = Number(rawPrimary);

    if (rawPrimary === "" || !Number.isInteger(primary) || primary <= 0) {
      return failure("missingPrimary");
    }
    if (!playedInstrumentTypeIds.includes(primary)) {
      return failure("invalidPrimary");
    }

    primaryPlayedInstrumentTypeId = primary;
  }

  try {
    await setOwnPlayedInstruments({
      playedInstrumentTypeIds,
      primaryPlayedInstrumentTypeId,
    });
  } catch (error) {
    return failureFromError(
      error,
      "[dashboard] the backend did not answer the played instruments change",
    );
  }

  revalidatePath(`/${localeFrom(formData)}/dashboard/profile`);

  return { status: "success" };
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
