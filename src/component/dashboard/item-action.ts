"use server";

import { revalidatePath } from "next/cache";
import {
  assign,
  changeLocation,
  changeStatus,
  createInstrument,
  createUniform,
  returnItem,
  updateItem,
} from "@/lib/api/endpoints/items";
import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";
import { languages } from "@/lib/i18n/setting";

/**
 * One Server Action behind every write of the inventory pages.
 *
 * The forms name their operation in a hidden field and this action picks the endpoint, so the list,
 * the new-item panel and the four cards of the detail page share a single `useActionState`. It never
 * throws for a rejected write: the form state carries a stable code the client translates, and the
 * backend message is only extra detail. `revalidatePath` runs outside the `try` so a redirected
 * render cannot be mistaken for an offline backend. Every result echoes the scope of the form that
 * submitted, so the page shows the confirmation or the error beside that form alone.
 */

export interface ItemActionState {
  status: "idle" | "error" | "success";
  /** The form that submitted: the operation it named. */
  scope?: string;
  code?:
    | "missingName"
    | "missingCategory"
    | "missingSize"
    | "missingId"
    | "missingStatus"
    | "unknown"
    | FailureCode
    | "offline";
  detail?: string;
}

type Operation =
  | "create"
  | "update"
  | "assign"
  | "return"
  | "status"
  | "location";

/** Family of the item the create form is filling. */
type Kind = "instrument" | "uniform";

const OPERATIONS: readonly Operation[] = [
  "create",
  "update",
  "assign",
  "return",
  "status",
  "location",
];

const KINDS: readonly Kind[] = ["instrument", "uniform"];

/** `POST`/`PUT` of the inventory operation the form names. */
export async function itemAction(
  _previousState: ItemActionState,
  formData: FormData,
): Promise<ItemActionState> {
  const operation = readField(formData, "operation");
  const scope = operation;

  if (!isOperation(operation)) return failure("unknown", undefined, scope);

  switch (operation) {
    case "create":
      return createItem(formData, scope);
    case "update":
      return updateFields(formData, scope);
    case "assign":
      return lendItem(formData, scope);
    case "return":
      return takeBackItem(formData, scope);
    case "status":
      return changeItemStatus(formData, scope);
    case "location":
      return changeItemLocation(formData, scope);
  }
}

/** Adds an instrument or a uniform to the inventory. */
async function createItem(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const kind = readField(formData, "kind");

  if (!isKind(kind)) return failure("unknown", undefined, scope);

  const name = readField(formData, "name");

  if (!name) return failure("missingName", undefined, scope);

  const categoryId = readId(formData, "categoryId");

  if (categoryId === null) return failure("missingCategory", undefined, scope);

  const location = readOptionalId(formData, "locationId");

  if (!location.valid) return failure("unknown", undefined, scope);

  // Both creation contracts require `tagIds`: the form posts one hidden field per picked tag, the
  // same repeated shape the update path reads.
  const tagIds = readIds(formData, "tagIds");

  if (kind === "uniform") {
    const size = readField(formData, "size");

    if (!size) return failure("missingSize", undefined, scope);

    return perform(
      async () => {
        const created = await createUniform({
          categoryId,
          name,
          size,
          locationId: location.value,
          tagIds,
        });

        return created.id;
      },
      formData,
      scope,
    );
  }

  const brand = readField(formData, "brand");

  return perform(
    async () => {
      const created = await createInstrument({
        categoryId,
        name,
        brand,
        locationId: location.value,
        tagIds,
      });

      return created.id;
    },
    formData,
    scope,
  );
}

/** Updates the descriptive fields of one item. */
async function updateFields(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const itemId = readId(formData, "id");

  if (itemId === null) return failure("missingId", undefined, scope);

  const name = readField(formData, "name");

  if (!name) return failure("missingName", undefined, scope);

  const categoryId = readId(formData, "categoryId");

  if (categoryId === null) return failure("missingCategory", undefined, scope);

  const location = readOptionalId(formData, "locationId");

  if (!location.valid) return failure("unknown", undefined, scope);

  // `ItemUpdateRequest` requires `tagIds` and replaces the list, so the form sends back the ids
  // the item already had: editing a name must not silently drop the tags of the item.
  //
  // A form that could not read the location catalog leaves the `locationId` field out entirely, so
  // the current location of the item is kept instead of being cleared by an empty select.
  const keepsLocation = !formData.has("locationId");
  const tagIds = readIds(formData, "tagIds");
  const brand = readField(formData, "brand");
  const size = readField(formData, "size");

  return perform(
    async () => {
      await updateItem(itemId, {
        name,
        categoryId,
        tagIds,
        ...(keepsLocation ? {} : { locationId: location.value }),
        // A field the form did not render is left out, so the contract keeps the stored value
        // instead of the update clearing it: an instrument has no size field, a uniform no brand.
        ...(formData.has("brand") ? { brand: brand || null } : {}),
        ...(formData.has("size") ? { size: size || null } : {}),
      });

      return itemId;
    },
    formData,
    scope,
  );
}

/** Lends the item to a member. */
async function lendItem(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const itemId = readId(formData, "id");

  if (itemId === null) return failure("missingId", undefined, scope);

  const personId = readId(formData, "personId");

  if (personId === null) return failure("missingId", undefined, scope);

  return perform(
    async () => {
      await assign({ personId, itemId });

      return itemId;
    },
    formData,
    scope,
  );
}

/** Takes the item back from the member who holds it. */
async function takeBackItem(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const itemId = readId(formData, "id");

  if (itemId === null) return failure("missingId", undefined, scope);

  const personId = readId(formData, "personId");

  if (personId === null) return failure("missingId", undefined, scope);

  return perform(
    async () => {
      await returnItem(personId, itemId);

      return itemId;
    },
    formData,
    scope,
  );
}

/** Changes the status of the item. */
async function changeItemStatus(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const itemId = readId(formData, "id");

  if (itemId === null) return failure("missingId", undefined, scope);

  const statusId = readId(formData, "statusId");

  if (statusId === null) return failure("missingStatus", undefined, scope);

  const note = readField(formData, "note") || null;

  return perform(
    async () => {
      await changeStatus(itemId, { statusId, note });

      return itemId;
    },
    formData,
    scope,
  );
}

/** Moves the item, or clears its location when the form sends none. */
async function changeItemLocation(
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  const itemId = readId(formData, "id");

  if (itemId === null) return failure("missingId", undefined, scope);

  const location = readOptionalId(formData, "locationId");

  if (!location.valid) return failure("unknown", undefined, scope);

  const note = readField(formData, "note") || null;

  return perform(
    async () => {
      await changeLocation(itemId, { locationId: location.value, note });

      return itemId;
    },
    formData,
    scope,
  );
}

/** Runs one write and turns its outcome into form state. */
async function perform(
  write: () => Promise<number | null>,
  formData: FormData,
  scope: string,
): Promise<ItemActionState> {
  let itemId: number | null = null;

  try {
    itemId = await write();
  } catch (error) {
    if (isApiError(error))
      return failure(failureCodeFor(error), error.message, scope);

    console.error("[dashboard] the backend did not answer", error);
    return failure("offline", undefined, scope);
  }

  revalidateInventory(formData, itemId);

  return { status: "success", scope };
}

/**
 * Revalidates the list and the detail the form came from.
 *
 * Lending and taking back also change what the holder's page lists, so the member pages follow when
 * the form carried the member id.
 */
function revalidateInventory(formData: FormData, itemId: number | null): void {
  const lng = localeFrom(formData);

  revalidatePath(`/${lng}/dashboard/inventory`);

  if (itemId !== null) {
    revalidatePath(`/${lng}/dashboard/inventory/${itemId}`);
  }

  const personId = readId(formData, "personId");

  if (personId !== null) {
    revalidatePath(`/${lng}/dashboard/members`);
    revalidatePath(`/${lng}/dashboard/members/${personId}`);
  }
}

function failure(
  code: NonNullable<ItemActionState["code"]>,
  detail: string | undefined,
  scope: string,
): ItemActionState {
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

/** An optional id: blank means "none", anything else has to be a positive integer. */
function readOptionalId(
  formData: FormData,
  name: string,
): { valid: boolean; value: number | null } {
  if (!readField(formData, name)) return { valid: true, value: null };

  const value = readId(formData, name);

  return { valid: value !== null, value };
}

/** Every value of a repeated id field, ignoring blanks and anything that is not a positive integer. */
function readIds(formData: FormData, name: string): number[] {
  return formData
    .getAll(name)
    .map((value) => Number(value.toString().trim()))
    .filter((value) => Number.isInteger(value) && value > 0);
}

function isOperation(value: string): value is Operation {
  return OPERATIONS.some((operation) => operation === value);
}

function isKind(value: string): value is Kind {
  return KINDS.some((kind) => kind === value);
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
