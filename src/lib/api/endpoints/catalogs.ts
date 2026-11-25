import { apiRequest, type SessionOptions } from "../client";
import type { CatalogEntryRequest, CatalogEntryResponse } from "../types";

/**
 * Editable catalogs: locations, item statuses, tags and played instrument types.
 *
 * All four share the same request and response shapes, so the operations are built once and
 * exported under the `operationId` name of each catalog.
 *
 * The readers accept the session options of a render: a page that lists a catalog must not rotate
 * the session while it renders.
 */

interface CatalogOperations {
  create(body: CatalogEntryRequest): Promise<CatalogEntryResponse>;
  list(options?: SessionOptions): Promise<CatalogEntryResponse[]>;
  update(id: number, body: CatalogEntryRequest): Promise<CatalogEntryResponse>;
  deactivate(id: number): Promise<CatalogEntryResponse>;
}

function catalogOperations(path: string): CatalogOperations {
  return {
    create: (body) => apiRequest(path, { method: "POST", body }),
    list: (options) => apiRequest(path, options),
    update: (id, body) => apiRequest(`${path}/${id}`, { method: "PUT", body }),
    deactivate: (id) => apiRequest(`${path}/${id}`, { method: "DELETE" }),
  };
}

const locationsCatalog = catalogOperations("/locations");
const statusesCatalog = catalogOperations("/statuses");
const tagsCatalog = catalogOperations("/tags");
const playedInstrumentTypesCatalog = catalogOperations(
  "/played-instrument-types",
);

/** `POST /locations` (`createLocation`). */
export const createLocation = locationsCatalog.create;
/** `GET /locations` (`locations`) — active locations. */
export const locations = locationsCatalog.list;
/** `PUT /locations/{id}` (`updateLocation`). */
export const updateLocation = locationsCatalog.update;
/** `DELETE /locations/{id}` (`deactivateLocation`). */
export const deactivateLocation = locationsCatalog.deactivate;

/** `POST /statuses` (`createStatus`). */
export const createStatus = statusesCatalog.create;
/** `GET /statuses` (`statuses`) — active item statuses. */
export const statuses = statusesCatalog.list;
/** `PUT /statuses/{id}` (`updateStatus`). */
export const updateStatus = statusesCatalog.update;
/** `DELETE /statuses/{id}` (`deactivateStatus`). */
export const deactivateStatus = statusesCatalog.deactivate;

/** `POST /tags` (`createTag`). */
export const createTag = tagsCatalog.create;
/** `GET /tags` (`tags`) — active tags. */
export const tags = tagsCatalog.list;
/** `PUT /tags/{id}` (`updateTag`). */
export const updateTag = tagsCatalog.update;
/** `DELETE /tags/{id}` (`deactivateTag`). */
export const deactivateTag = tagsCatalog.deactivate;

/** `POST /played-instrument-types` (`createPlayedInstrumentType`). */
export const createPlayedInstrumentType = playedInstrumentTypesCatalog.create;
/** `GET /played-instrument-types` (`playedInstrumentTypes`) — active played instrument types. */
export const playedInstrumentTypes = playedInstrumentTypesCatalog.list;
/** `PUT /played-instrument-types/{id}` (`updatePlayedInstrumentType`). */
export const updatePlayedInstrumentType = playedInstrumentTypesCatalog.update;
/** `DELETE /played-instrument-types/{id}` (`deactivatePlayedInstrumentType`). */
export const deactivatePlayedInstrumentType =
  playedInstrumentTypesCatalog.deactivate;

/** `GET /admin/catalogs/{catalog}` (`allEntries`) — any catalog including deactivated entries. */
export function allEntries(
  catalog: string,
  options: SessionOptions = {},
): Promise<CatalogEntryResponse[]> {
  return apiRequest(`/admin/catalogs/${encodeURIComponent(catalog)}`, options);
}

/** Every catalog operation keyed by its `operationId`. */
export const catalogsApi = {
  createLocation,
  locations,
  updateLocation,
  deactivateLocation,
  createStatus,
  statuses,
  updateStatus,
  deactivateStatus,
  createTag,
  tags,
  updateTag,
  deactivateTag,
  createPlayedInstrumentType,
  playedInstrumentTypes,
  updatePlayedInstrumentType,
  deactivatePlayedInstrumentType,
  allEntries,
};
