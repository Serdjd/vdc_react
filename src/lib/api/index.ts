/**
 * Client for the `auth` backend described by `docs/api/auth-openapi.yaml`.
 *
 * Server-only. Every function is named after the `operationId` it implements; refresh the types
 * with `npm run api:types` after the spec changes.
 */

export {
  type ApiRequestOptions,
  apiRequest,
  type HttpMethod,
  type SessionOptions,
} from "./client";
export {
  allUsers,
  authApi,
  authenticate,
  authenticatedUser,
  invite,
  register,
} from "./endpoints/auth";
export {
  allEntries,
  catalogsApi,
  locations,
  playedInstrumentTypes,
  statuses,
  tags,
} from "./endpoints/catalogs";
export {
  allCategories,
  categories,
  categoriesApi,
  createCategory,
  deactivateCategory,
  updateCategory,
} from "./endpoints/categories";
export {
  allGroups,
  appointLeader,
  createGroup,
  deactivateGroup,
  groups,
  groupsApi,
  removeLeader,
  updateGroup,
} from "./endpoints/groups";
export {
  assign,
  changeLocation,
  changeStatus,
  createInstrument,
  createUniform,
  item,
  itemHistory,
  items,
  itemsApi,
  returnItem,
  updateItem,
} from "./endpoints/items";
export {
  createPerson,
  people,
  peopleApi,
  person,
  updatePerson,
} from "./endpoints/people";
export {
  addUsers,
  createRehearsal,
  listRehearsals,
  listUsers,
  rehearsalsApi,
  removeRehearsal,
  removeUsers,
  takeAttendance,
  updateAttendance,
} from "./endpoints/rehearsals";
export { ApiConfigError, ApiError, isApiError } from "./errors";
export { instantIso, instantMillis } from "./instant";
export * from "./types";
