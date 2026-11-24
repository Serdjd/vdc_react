import { apiRequest, type SessionOptions } from "../client";
import type {
  CategoryCreateRequest,
  CategoryRemovedResponse,
  CategoryResponse,
  CategoryUpdateRequest,
} from "../types";

/**
 * Instrument and uniform categories.
 *
 * The exported names are the `operationId` values of `auth-openapi.yaml`.
 */

/** `GET /categories` (`categories`) — active categories. */
export function categories(
  options: SessionOptions = {},
): Promise<CategoryResponse[]> {
  return apiRequest("/categories", options);
}

/** `POST /categories` (`createCategory`) — creates a category. */
export function createCategory(
  body: CategoryCreateRequest,
): Promise<CategoryResponse> {
  return apiRequest("/categories", { method: "POST", body });
}

/** `PUT /categories/{id}` (`updateCategory`) — updates code, name and active flag. */
export function updateCategory(
  id: number,
  body: CategoryUpdateRequest,
): Promise<CategoryResponse> {
  return apiRequest(`/categories/${id}`, { method: "PUT", body });
}

/** `DELETE /categories/{id}` (`deactivateCategory`) — deactivates, never deletes. */
export function deactivateCategory(
  id: number,
): Promise<CategoryRemovedResponse> {
  return apiRequest(`/categories/${id}`, { method: "DELETE" });
}

/** `GET /admin/categories` (`allCategories`) — categories including the deactivated ones. */
export function allCategories(
  options: SessionOptions = {},
): Promise<CategoryResponse[]> {
  return apiRequest("/admin/categories", options);
}

/** Every category operation keyed by its `operationId`. */
export const categoriesApi = {
  categories,
  createCategory,
  updateCategory,
  deactivateCategory,
  allCategories,
};
