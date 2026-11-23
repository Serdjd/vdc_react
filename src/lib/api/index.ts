/**
 * Client for the `auth` backend described by `docs/api/auth-openapi.yaml`.
 *
 * Server-only. Every function is named after the `operationId` it implements; refresh the types
 * with `npm run api:types` after the spec changes.
 */

export { type ApiRequestOptions, apiRequest, type HttpMethod } from "./client";
export {
  allUsers,
  authApi,
  authenticate,
  authenticatedUser,
  invite,
  refreshToken,
  register,
} from "./endpoints/auth";
export { allEntries, catalogsApi } from "./endpoints/catalogs";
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
  changeInstrumentLocation,
  changeInstrumentStatus,
  createInstrument,
  instrument,
  instrumentHistory,
  instruments,
  instrumentsApi,
  updateInstrument,
} from "./endpoints/instruments";
export {
  assignInstrument,
  assignUniform,
  createPerson,
  people,
  peopleApi,
  person,
  returnInstrument,
  returnUniform,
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
export {
  changeUniformLocation,
  changeUniformStatus,
  createUniform,
  uniform,
  uniformHistory,
  uniforms,
  uniformsApi,
  updateUniform,
} from "./endpoints/uniforms";
export { ApiConfigError, ApiError, isApiError } from "./errors";
export * from "./types";
