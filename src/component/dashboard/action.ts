"use server";

import { revalidatePath } from "next/cache";
import {
  createLocation,
  createPlayedInstrumentType,
  createStatus,
  createTag,
  deactivateLocation,
  deactivatePlayedInstrumentType,
  deactivateStatus,
  deactivateTag,
  updateLocation,
  updatePlayedInstrumentType,
  updateStatus,
  updateTag,
} from "@/lib/api/endpoints/catalogs";
import {
  createCategory,
  deactivateCategory,
  updateCategory,
} from "@/lib/api/endpoints/categories";
import {
  createGroup,
  deactivateGroup,
  updateGroup,
} from "@/lib/api/endpoints/groups";
import { type FailureCode, failureCodeFor, isApiError } from "@/lib/api/errors";
import type { CatalogEntryRequest } from "@/lib/api/types";
import { languages } from "@/lib/i18n/setting";

/**
 * One Server Action behind every card of the settings page.
 *
 * The six catalogs the backend exposes share four operations, so the form names its catalog and its
 * operation in two hidden fields and this action picks the endpoint. It never throws for a rejected
 * write: the form state carries a stable code the client translates, and the backend message is
 * only extra detail. `revalidatePath` runs outside the `try` so a redirected render cannot be
 * mistaken for an offline backend.
 */

export interface CatalogActionState {
  status: "idle" | "error";
  code?:
    | "missingName"
    | "missingCode"
    | "missingType"
    | "unknown"
    | FailureCode
    | "offline";
  detail?: string;
}

type Operation = "create" | "rename" | "deactivate" | "reactivate";

type CatalogId =
  | "locations"
  | "statuses"
  | "tags"
  | "played-instrument-types"
  | "categories"
  | "groups";

type EntryCatalogId = Exclude<CatalogId, "categories" | "groups">;

type CategoryType = "INSTRUMENT" | "UNIFORM";

const OPERATIONS: readonly Operation[] = [
  "create",
  "rename",
  "deactivate",
  "reactivate",
];

const CATALOGS: readonly CatalogId[] = [
  "locations",
  "statuses",
  "tags",
  "played-instrument-types",
  "categories",
  "groups",
];

const CATEGORY_TYPES: readonly CategoryType[] = ["INSTRUMENT", "UNIFORM"];

/** The four catalogs that share `CatalogEntryRequest`. */
interface EntryCatalogOperations {
  create: (body: CatalogEntryRequest) => Promise<unknown>;
  update: (id: number, body: CatalogEntryRequest) => Promise<unknown>;
  deactivate: (id: number) => Promise<unknown>;
}

const ENTRY_CATALOGS: Record<EntryCatalogId, EntryCatalogOperations> = {
  locations: {
    create: createLocation,
    update: updateLocation,
    deactivate: deactivateLocation,
  },
  statuses: {
    create: createStatus,
    update: updateStatus,
    deactivate: deactivateStatus,
  },
  tags: {
    create: createTag,
    update: updateTag,
    deactivate: deactivateTag,
  },
  "played-instrument-types": {
    create: createPlayedInstrumentType,
    update: updatePlayedInstrumentType,
    deactivate: deactivatePlayedInstrumentType,
  },
};

/** `POST`/`PUT`/`DELETE` of the catalog named by the form. */
export async function catalogAction(
  _previousState: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  const operation = readField(formData, "operation");
  const catalog = readField(formData, "catalog");

  if (!isOperation(operation)) return failure("unknown");
  if (!isCatalog(catalog)) return failure("unknown");

  if (operation === "deactivate") {
    const id = readId(formData);

    if (id === null) return failure("unknown");
    if (catalog === "categories")
      return perform(() => deactivateCategory(id), formData);
    if (catalog === "groups")
      return perform(() => deactivateGroup(id), formData);

    return perform(() => ENTRY_CATALOGS[catalog].deactivate(id), formData);
  }

  const name = readField(formData, "name");

  if (!name) return failure("missingName");

  const code = readField(formData, "code");

  if (operation === "create") {
    if (catalog === "categories") {
      if (!code) return failure("missingCode");

      const type = readField(formData, "type");

      if (!isCategoryType(type)) return failure("missingType");

      return perform(() => createCategory({ code, name, type }), formData);
    }

    if (catalog === "groups")
      return perform(() => createGroup({ name }), formData);

    return perform(() => ENTRY_CATALOGS[catalog].create({ name }), formData);
  }

  // `rename` and `reactivate` are the same update: the API has no reactivate operation, so a
  // reactivated entry is an update that carries its name (and its code, for a category) back.
  const id = readId(formData);

  if (id === null) return failure("unknown");

  const active = operation === "reactivate" ? true : undefined;

  if (catalog === "categories") {
    if (!code) return failure("missingCode");

    return perform(() => updateCategory(id, { code, name, active }), formData);
  }

  if (catalog === "groups") {
    return perform(() => updateGroup(id, { name, active }), formData);
  }

  return perform(
    () => ENTRY_CATALOGS[catalog].update(id, { name, active }),
    formData,
  );
}

/** Runs one write and turns its outcome into form state. */
async function perform(
  write: () => Promise<unknown>,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    await write();
  } catch (error) {
    if (isApiError(error)) return failure(failureCodeFor(error), error.message);

    console.error("[settings] the backend did not answer", error);
    return failure("offline");
  }

  revalidatePath(settingsPath(formData));

  return { status: "idle" };
}

function failure(
  code: NonNullable<CatalogActionState["code"]>,
  detail?: string,
): CatalogActionState {
  return { status: "error", code, detail };
}

function readField(formData: FormData, name: string): string {
  return formData.get(name)?.toString().trim() ?? "";
}

/** A catalog id the form carries, or `null` when it is not a positive integer. */
function readId(formData: FormData): number | null {
  const value = Number(readField(formData, "id"));

  return Number.isInteger(value) && value > 0 ? value : null;
}

function isOperation(value: string): value is Operation {
  return OPERATIONS.some((operation) => operation === value);
}

function isCatalog(value: string): value is CatalogId {
  return CATALOGS.some((catalog) => catalog === value);
}

function isCategoryType(value: string): value is CategoryType {
  return CATEGORY_TYPES.some((type) => type === value);
}

function settingsPath(formData: FormData): string {
  return `/${localeFrom(formData)}/dashboard/settings`;
}

/** Locale segment of the route the form was rendered on. */
function localeFrom(formData: FormData): string {
  const requested = readField(formData, "lng");
  const supported = languages.find((language) => language === requested);

  return supported ?? "es";
}
