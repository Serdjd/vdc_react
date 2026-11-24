import type { components } from "./schema";

type Schemas = components["schemas"];

export type AuthResponse = Schemas["AuthResponse"];
export type InvitationRequest = Schemas["InvitationRequest"];
export type LoginUserRequest = Schemas["LoginUserRequest"];
export type RegisterUserRequest = Schemas["RegisterUserRequest"];
export type RefreshTokenRequest = Schemas["RefreshTokenRequest"];
export type UserProfileResponse = Schemas["UserProfileResponse"];
export type User = Schemas["User"];

export type TakeAttendanceRequestDto = Schemas["TakeAttendanceRequestDto"];
export type UpdateAttendanceRequestDto = Schemas["UpdateAttendanceRequestDto"];
export type RehearsalRequestDto = Schemas["RehearsalRequestDto"];
export type RehearsalResponseDto = Schemas["RehearsalResponseDto"];
export type UserRehearsalResponseDto = Schemas["UserRehearsalResponseDto"];
export type RehearsalUserResponse = Schemas["RehearsalUserResponse"];

export type PersonUpsertRequest = Schemas["PersonUpsertRequest"];
export type PersonResponseDto = Schemas["PersonResponseDto"];
export type PersonItemAssignmentRequest =
  Schemas["PersonItemAssignmentRequest"];
export type AssignmentResponse = Schemas["AssignmentResponse"];

export type Item = Schemas["Item"];
export type ItemAssignment = Schemas["ItemAssignment"];
export type ItemStatus = Schemas["ItemStatus"];
export type ItemUpdateRequest = Schemas["ItemUpdateRequest"];
export type Category = Schemas["Category"];
export type Location = Schemas["Location"];
export type Tag = Schemas["Tag"];
export type InstrumentCreationDto = Schemas["InstrumentCreationDto"];
export type UniformCreationDto = Schemas["UniformCreationDto"];
export type InventoryItemResponse = Schemas["InventoryItemResponse"];
export type LocationChangeRequest = Schemas["LocationChangeRequest"];
export type StatusChangeRequest = Schemas["StatusChangeRequest"];
export type ItemHistoryResponse = Schemas["ItemHistoryResponse"];

export type CategoryCreateRequest = Schemas["CategoryCreateRequest"];
export type CategoryUpdateRequest = Schemas["CategoryUpdateRequest"];
export type CategoryResponse = Schemas["CategoryResponse"];
export type CategoryRemovedResponse = Schemas["CategoryRemovedResponse"];

export type CatalogEntryRequest = Schemas["CatalogEntryRequest"];
export type CatalogEntryResponse = Schemas["CatalogEntryResponse"];
export type CatalogReferenceResponse = Schemas["CatalogReferenceResponse"];

export type GroupRequest = Schemas["GroupRequest"];
export type GroupLeaderRequest = Schemas["GroupLeaderRequest"];
export type GroupResponse = Schemas["GroupResponse"];

export type { components, operations, paths } from "./schema";
