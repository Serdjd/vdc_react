import { apiRequest, type SessionOptions } from "../client";
import type {
  InstrumentCreationDto,
  InstrumentUpdateRequest,
  InventoryItemResponse,
  ItemHistoryResponse,
  LocationChangeRequest,
  StatusChangeRequest,
} from "../types";

/**
 * Instrument inventory operations.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /instruments` (`instruments`) — every instrument with its category, status and holder. */
export function instruments(
  options: SessionOptions = {},
): Promise<InventoryItemResponse[]> {
  return apiRequest("/instruments", options);
}

/** `GET /instruments/{id}` (`instrument`) — one instrument. */
export function instrument(id: number): Promise<InventoryItemResponse> {
  return apiRequest(`/instruments/${id}`);
}

/** `POST /instruments` (`createInstrument`) — adds an instrument to the inventory. */
export function createInstrument(
  body: InstrumentCreationDto,
): Promise<InventoryItemResponse> {
  return apiRequest("/instruments", { method: "POST", body });
}

/** `PUT /instruments/{id}` (`updateInstrument`) — updates the descriptive fields. */
export function updateInstrument(
  id: number,
  body: InstrumentUpdateRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/instruments/${id}`, { method: "PUT", body });
}

/** `PUT /instruments/{id}/location` (`changeInstrumentLocation`) — moves it. */
export function changeInstrumentLocation(
  id: number,
  body: LocationChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/instruments/${id}/location`, { method: "PUT", body });
}

/** `PUT /instruments/{id}/status` (`changeInstrumentStatus`) — changes its status. */
export function changeInstrumentStatus(
  id: number,
  body: StatusChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/instruments/${id}/status`, { method: "PUT", body });
}

/** `GET /instruments/{id}/history` (`instrumentHistory`) — physical history of the instrument. */
export function instrumentHistory(id: number): Promise<ItemHistoryResponse[]> {
  return apiRequest(`/instruments/${id}/history`);
}

/** Every instrument operation keyed by its `operationId`. */
export const instrumentsApi = {
  instruments,
  instrument,
  createInstrument,
  updateInstrument,
  changeInstrumentLocation,
  changeInstrumentStatus,
  instrumentHistory,
};
