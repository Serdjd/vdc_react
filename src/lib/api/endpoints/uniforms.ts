import { apiRequest, type SessionOptions } from "../client";
import type {
  InventoryItemResponse,
  ItemHistoryResponse,
  LocationChangeRequest,
  StatusChangeRequest,
  UniformCreationDto,
  UniformUpdateRequest,
} from "../types";

/**
 * Uniform inventory operations.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /uniforms` (`uniforms`) — every uniform with its category, status and holder. */
export function uniforms(
  options: SessionOptions = {},
): Promise<InventoryItemResponse[]> {
  return apiRequest("/uniforms", options);
}

/** `GET /uniforms/{id}` (`uniform`) — one uniform. */
export function uniform(id: number): Promise<InventoryItemResponse> {
  return apiRequest(`/uniforms/${id}`);
}

/** `POST /uniforms` (`createUniform`) — adds a uniform to the inventory. */
export function createUniform(
  body: UniformCreationDto,
): Promise<InventoryItemResponse> {
  return apiRequest("/uniforms", { method: "POST", body });
}

/** `PUT /uniforms/{id}` (`updateUniform`) — updates the descriptive fields. */
export function updateUniform(
  id: number,
  body: UniformUpdateRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/uniforms/${id}`, { method: "PUT", body });
}

/** `PUT /uniforms/{id}/location` (`changeUniformLocation`) — moves it. */
export function changeUniformLocation(
  id: number,
  body: LocationChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/uniforms/${id}/location`, { method: "PUT", body });
}

/** `PUT /uniforms/{id}/status` (`changeUniformStatus`) — changes its status. */
export function changeUniformStatus(
  id: number,
  body: StatusChangeRequest,
): Promise<InventoryItemResponse> {
  return apiRequest(`/uniforms/${id}/status`, { method: "PUT", body });
}

/** `GET /uniforms/{id}/history` (`uniformHistory`) — physical history of the uniform. */
export function uniformHistory(id: number): Promise<ItemHistoryResponse[]> {
  return apiRequest(`/uniforms/${id}/history`);
}

/** Every uniform operation keyed by its `operationId`. */
export const uniformsApi = {
  uniforms,
  uniform,
  createUniform,
  updateUniform,
  changeUniformLocation,
  changeUniformStatus,
  uniformHistory,
};
