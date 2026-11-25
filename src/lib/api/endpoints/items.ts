import { apiRequest, type SessionOptions } from "../client";
import type {
  AssignmentResponse,
  InstrumentCreationDto,
  InventoryItemResponse,
  ItemHistoryResponse,
  ItemUpdateRequest,
  LocationChangeRequest,
  PersonItemAssignmentRequest,
  StatusChangeRequest,
  UniformCreationDto,
} from "../types";

/**
 * Inventory operations over the unified `Item` model.
 *
 * Instruments and uniforms are no longer separate collections: they are two creation paths of the
 * same one, and every read, move, status change and assignment is item-level.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** Session options of the inventory read plus the family filter the backend accepts. */
export interface ItemsOptions extends SessionOptions {
  /** Family filter. The spec declares it as an open string, so it is passed through unchanged. */
  type?: string;
}

/** `GET /items` (`items`) — every item of the inventory, optionally a single family. */
export function items(
  options: ItemsOptions = {},
): Promise<InventoryItemResponse[]> {
  const { type, ...session } = options;

  return apiRequest("/items", { ...session, query: { type } });
}

/** `GET /items/{id}` (`item`) — one item with its category, status and holder. */
export function item(
  id: number,
  options: SessionOptions = {},
): Promise<InventoryItemResponse> {
  return apiRequest(`/items/${id}`, options);
}

/** `POST /items/instruments` (`createInstrument`) — adds an instrument to the inventory. */
export function createInstrument(
  body: InstrumentCreationDto,
): Promise<InventoryItemResponse> {
  return apiRequest("/items/instruments", { method: "POST", body });
}

/** `POST /items/uniforms` (`createUniform`) — adds a uniform to the inventory. */
export function createUniform(
  body: UniformCreationDto,
): Promise<InventoryItemResponse> {
  return apiRequest("/items/uniforms", { method: "POST", body });
}

/** `PUT /items/{id}` (`updateItem`) — updates the descriptive fields of one item. */
export function updateItem(
  id: number,
  body: ItemUpdateRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/items/${id}`, { method: "PUT", body });
}

/** `PUT /items/assignments` (`assign`) — lends an item to a member. */
export function assign(
  body: PersonItemAssignmentRequest,
): Promise<AssignmentResponse> {
  return apiRequest("/items/assignments", { method: "PUT", body });
}

/** `PUT /items/assignments/{personId}/{itemId}/return` (`returnItem`) — takes it back. */
export function returnItem(
  personId: number,
  itemId: number,
): Promise<AssignmentResponse> {
  return apiRequest(`/items/assignments/${personId}/${itemId}/return`, {
    method: "PUT",
  });
}

/** `PUT /items/{id}/location` (`changeLocation`) — moves the item. */
export function changeLocation(
  id: number,
  body: LocationChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/items/${id}/location`, { method: "PUT", body });
}

/** `PUT /items/{id}/status` (`changeStatus`) — changes the status of the item. */
export function changeStatus(
  id: number,
  body: StatusChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/items/${id}/status`, { method: "PUT", body });
}

/** `GET /items/{id}/history` (`itemHistory`) — physical history of the item. */
export function itemHistory(
  id: number,
  options: SessionOptions = {},
): Promise<ItemHistoryResponse[]> {
  return apiRequest(`/items/${id}/history`, options);
}

/** Every inventory operation keyed by its `operationId`. */
export const itemsApi = {
  items,
  item,
  createInstrument,
  createUniform,
  updateItem,
  assign,
  returnItem,
  changeLocation,
  changeStatus,
  itemHistory,
};
