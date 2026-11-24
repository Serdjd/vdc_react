"use server";

import { revalidatePath } from "next/cache";
import { createPerson, updatePerson } from "@/lib/api/endpoints/people";
import { isApiError } from "@/lib/api/errors";
import type { PersonUpsertRequest } from "@/lib/api/types";
import { languages } from "@/lib/i18n/setting";

/**
 * One Server Action behind the two member forms.
 *
 * The list creates a member and the detail page edits one, and both submit the same
 * `PersonUpsertRequest`, so a single hidden `operation` field picks the endpoint. Like the settings
 * action it never throws for a rejected write: the form state carries a stable code the client
 * translates, and the backend message is only extra detail.
 */

export interface MemberActionState {
  status: "idle" | "error";
  code?:
    | "missingName"
    | "missingGroup"
    | "missingId"
    | "unknown"
    | "backend"
    | "offline";
  detail?: string;
}

type Operation = "create" | "update";

const OPERATIONS: readonly Operation[] = ["create", "update"];

/** Multi-value fields of the two member forms. */
const TAG_FIELD = "tagIds";
const PLAYED_FIELD = "playedInstrumentTypeIds";

/** `POST`/`PUT` of the member operation the form names. */
export async function memberAction(
  _previousState: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const operation = readField(formData, "operation");

  if (!isOperation(operation)) return failure("unknown");

  const person = readPerson(formData);

  if (!person.ok) return person.state;

  if (operation === "create") {
    return perform(async () => (await createPerson(person.body)).id, formData);
  }

  const personId = readId(formData, "id");

  if (personId === null) return failure("missingId");

  return perform(async () => {
    await updatePerson(personId, person.body);

    return personId;
  }, formData);
}

/** The upsert body the form describes, or the code that rejects it. */
function readPerson(
  formData: FormData,
):
  | { ok: true; body: PersonUpsertRequest }
  | { ok: false; state: MemberActionState } {
  const fullName = readField(formData, "fullName");

  if (!fullName) return { ok: false, state: failure("missingName") };

  const groupId = readId(formData, "groupId");

  if (groupId === null) return { ok: false, state: failure("missingGroup") };

  const tagIds = readIds(formData, TAG_FIELD);
  const playedInstrumentTypeIds = readIds(formData, PLAYED_FIELD);

  if (tagIds === null || playedInstrumentTypeIds === null) {
    return { ok: false, state: failure("unknown") };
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
): Promise<MemberActionState> {
  let personId: number;

  try {
    personId = await write();
  } catch (error) {
    if (isApiError(error)) return failure("backend", error.message);

    console.error("[dashboard] the backend did not answer", error);
    return failure("offline");
  }

  revalidateMembers(formData, personId);

  return { status: "idle" };
}

/** Revalidates the members list and the detail the form came from. */
function revalidateMembers(formData: FormData, personId: number): void {
  const lng = localeFrom(formData);

  revalidatePath(`/${lng}/dashboard/members`);
  revalidatePath(`/${lng}/dashboard/members/${personId}`);
}

function failure(
  code: NonNullable<MemberActionState["code"]>,
  detail?: string,
): MemberActionState {
  return { status: "error", code, detail };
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
