"use server";

import { revalidatePath } from "next/cache";
import { createPerson, person, updatePerson } from "@/lib/api/endpoints/people";
import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";
import type { PersonUpsertRequest } from "@/lib/api/types";
import { languages } from "@/lib/i18n/setting";

/**
 * One Server Action behind the two member forms.
 *
 * The list creates a member and the detail page edits one, and both submit the same
 * `PersonUpsertRequest`, so a single hidden `operation` field picks the endpoint. Like the settings
 * action it never throws for a rejected write: the form state carries a stable code the client
 * translates, and the backend message is only extra detail. Every result echoes the scope of the
 * form that submitted, so the page shows the confirmation or the error beside that form alone.
 */

export interface MemberActionState {
  status: "idle" | "error" | "success";
  /** The form that submitted: the operation it named. */
  scope?: string;
  code?:
    | "missingName"
    | "missingGroup"
    | "missingId"
    | "unknown"
    | FailureCode
    | "offline";
  detail?: string;
}

type Operation = "create" | "update";

const OPERATIONS: readonly Operation[] = ["create", "update"];

/** Multi-value fields of the two member forms, and the markers that say each one was rendered. */
const TAG_FIELD = "tagIds";
const PLAYED_FIELD = "playedInstrumentTypeIds";
const TAG_SECTION = "tagSection";
const PLAYED_SECTION = "playedSection";

/** Values of the member before the edit, for the sections the form could not render. */
interface CurrentValues {
  tagIds: number[] | null;
  playedInstrumentTypeIds: number[] | null;
}

const EMPTY_CURRENT: CurrentValues = {
  tagIds: [],
  playedInstrumentTypeIds: [],
};

/**
 * The member as the backend has it, asked for only when a section did not render.
 *
 * Reading it from the record rather than from the form is what keeps a save from erasing values the
 * form never showed. `null` means the read failed: the save is refused rather than risk a wipe.
 */
async function currentValues(
  personId: number,
  formData: FormData,
): Promise<CurrentValues | null> {
  const needsTags = !formData.has(TAG_SECTION);
  const needsPlayed = !formData.has(PLAYED_SECTION);

  if (!needsTags && !needsPlayed) {
    return { tagIds: null, playedInstrumentTypeIds: null };
  }

  try {
    const record = await person(personId);

    return {
      tagIds: needsTags ? (record.tags ?? []).map((tag) => tag.id) : null,
      playedInstrumentTypeIds: needsPlayed
        ? (record.playedInstrumentTypes ?? []).map((type) => type.id)
        : null,
    };
  } catch (error) {
    console.error("[dashboard] could not read the member before saving", error);
    return null;
  }
}

/** `POST`/`PUT` of the member operation the form names. */
export async function memberAction(
  _previousState: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const operation = readField(formData, "operation");
  const scope = operation;

  if (!isOperation(operation)) return failure("unknown", undefined, scope);

  if (operation === "create") {
    // A new member has nothing to preserve: its sections are always rendered, so an unreadable
    // catalog simply means the member is created without those values.
    const created = readPerson(formData, EMPTY_CURRENT, scope);

    if (!created.ok) return created.state;

    return perform(
      async () => (await createPerson(created.body)).id,
      formData,
      scope,
    );
  }

  const personId = readId(formData, "id");

  if (personId === null) return failure("missingId", undefined, scope);

  const current = await currentValues(personId, formData);

  if (current === null) return failure("backend", undefined, scope);

  const person = readPerson(formData, current, scope);

  if (!person.ok) return person.state;

  return perform(
    async () => {
      await updatePerson(personId, person.body);

      return personId;
    },
    formData,
    scope,
  );
}

/** The upsert body the form describes, or the code that rejects it. */
function readPerson(
  formData: FormData,
  current: CurrentValues,
  scope: string,
):
  | { ok: true; body: PersonUpsertRequest }
  | { ok: false; state: MemberActionState } {
  const fullName = readField(formData, "fullName");

  if (!fullName)
    return { ok: false, state: failure("missingName", undefined, scope) };

  const groupId = readId(formData, "groupId");

  if (groupId === null) {
    return { ok: false, state: failure("missingGroup", undefined, scope) };
  }

  // A section that did not render (its catalog could not be read) carries no marker, and the
  // posted ids say nothing about what the member already had: those values are kept instead of
  // being replaced by an empty list.
  const tagIds = formData.has(TAG_SECTION)
    ? readIds(formData, TAG_FIELD)
    : current.tagIds;
  const playedInstrumentTypeIds = formData.has(PLAYED_SECTION)
    ? readIds(formData, PLAYED_FIELD)
    : current.playedInstrumentTypeIds;

  if (tagIds === null || playedInstrumentTypeIds === null) {
    return { ok: false, state: failure("unknown", undefined, scope) };
  }

  return {
    ok: true,
    body: {
      fullName,
      groupId,
      // The contract types the phone as a required string, and the form may leave it blank.
      phone: readField(formData, "phone"),
      federated: isChecked(formData, "federated"),
      tagIds,
      playedInstrumentTypeIds,
    },
  };
}

/** Runs one write and turns its outcome into form state. */
async function perform(
  write: () => Promise<number>,
  formData: FormData,
  scope: string,
): Promise<MemberActionState> {
  let personId: number;

  try {
    personId = await write();
  } catch (error) {
    if (isApiError(error))
      return failure(failureCodeFor(error), error.message, scope);

    console.error("[dashboard] the backend did not answer", error);
    return failure("offline", undefined, scope);
  }

  revalidateMembers(formData, personId);

  return { status: "success", scope };
}

/** Revalidates the members list and the detail the form came from. */
function revalidateMembers(formData: FormData, personId: number): void {
  const lng = localeFrom(formData);

  revalidatePath(`/${lng}/dashboard/members`);
  revalidatePath(`/${lng}/dashboard/members/${personId}`);
}

function failure(
  code: NonNullable<MemberActionState["code"]>,
  detail: string | undefined,
  scope: string,
): MemberActionState {
  return { status: "error", code, detail, scope };
}

function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

/** A form id, or `null` when it is not a positive integer. */
function readId(formData: FormData, name: string): number | null {
  const value = Number(readField(formData, name));

  return Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Every id a repeated checkbox field carries, or `null` when one of them is not a positive integer.
 *
 * A field that was never checked is simply absent, which is an empty list and not a rejection.
 */
function readIds(formData: FormData, name: string): number[] | null {
  const values = formData
    .getAll(name)
    .map((value) => value.toString().trim())
    .filter(Boolean);

  const ids: number[] = [];

  for (const value of values) {
    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) return null;

    ids.push(id);
  }

  return ids;
}

/** True when a checkbox was submitted checked. */
function isChecked(formData: FormData, name: string): boolean {
  const value = readField(formData, name);

  return value === "true" || value === "on";
}

function isOperation(value: string): value is Operation {
  return OPERATIONS.some((operation) => operation === value);
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
