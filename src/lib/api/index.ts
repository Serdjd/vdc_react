/**
 * Client for the `auth` backend described by `docs/api/auth-openapi.yaml`.
 *
 * Server-only. Every function is named after the `operationId` it implements; refresh the types
 * with `pnpm api:types` after the spec changes.
 */

export {
  type ApiBytesAnswer,
  type ApiRequestOptions,
  apiRequest,
  apiRequestBytes,
  type HttpMethod,
  type SessionOptions,
} from "./client";
export {
  allUsers,
  authApi,
  authenticate,
  authenticatedUser,
  invite,
  listInvitations,
  register,
  revokeInvitation,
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
  memberProfile,
  membersApi,
  ownProfile,
  setOwnPlayedInstruments,
  updateOwnProfile,
  uploadOwnPhoto,
} from "./endpoints/members";
export {
  createPerson,
  people,
  peopleApi,
  person,
  updatePerson,
} from "./endpoints/people";
export {
  addRehearsalMembers,
  createRehearsal,
  createRehearsalLocation,
  deleteRehearsal,
  getRehearsal,
  listRehearsalLocations,
  listRehearsalMembers,
  listRehearsals,
  rehearsalLocationsApi,
  rehearsalsApi,
  removeRehearsalMembers,
  respondToRehearsal,
  takeAttendance,
  updateRehearsal,
  updateRehearsalLocation,
  updateRehearsalState,
} from "./endpoints/rehearsals";
export { ApiConfigError, ApiError, isApiError } from "./errors";
export { instantIso, instantMillis } from "./instant";
export * from "./types";
