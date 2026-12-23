import type { components } from "./schema";

type Schemas = components["schemas"];

export type AuthResponse = Schemas["AuthResponse"];
export type InvitationRequest = Schemas["InvitationRequest"];
export type InvitationResponse = Schemas["InvitationResponse"];
export type InvitationSummaryResponse = Schemas["InvitationSummaryResponse"];
/** One invitation as the invitations screen lists it. */
export type InvitationSummary = InvitationSummaryResponse;
/** The derived state of an invitation, as the backend reports it. */
export type InvitationStatus = InvitationSummary["status"];
export type LoginUserRequest = Schemas["LoginUserRequest"];
export type RegisterUserRequest = Schemas["RegisterUserRequest"];
export type RefreshTokenRequest = Schemas["RefreshTokenRequest"];
export type UserProfileResponse = Schemas["UserProfileResponse"];

export type RehearsalRequestDto = Schemas["RehearsalRequestDto"];
export type RehearsalResponseDto = Schemas["RehearsalResponseDto"];
export type RehearsalUpdateResponseDto = Schemas["RehearsalUpdateResponseDto"];
export type RehearsalStateRequestDto = Schemas["RehearsalStateRequestDto"];
export type PersonRehearsalResponseDto = Schemas["PersonRehearsalResponseDto"];
export type RehearsalPersonResponse = Schemas["RehearsalPersonResponse"];
/**
 * A person of a rehearsal: the full row (with attendance and registration) when the members are
 * listed, and only `{id, name}` when the persons left out (`excluded`) are the ones listed.
 */
export type RehearsalMember =
  | Schemas["RehearsalPersonResponseDto"]
  | Schemas["Summary"];
/**
 * One convoked person of `GET /rehearsals/{id}`.
 *
 * The two acts travel in their own fields: `response` is the musician's answer and `attendance` the
 * leader's mark, so a mark never erases an answer. `PENDING` is the explicit "not marked yet" of
 * the mark enum, not a third answer.
 */
export type RehearsalMemberRow = Schemas["Member"];
/** One mark of `takeAttendance`: `PENDING` is "not marked yet", never a mark of its own. */
export type AttendanceMarkRequestDto = Schemas["AttendanceMarkRequestDto"];
/** The body of `respondToRehearsal`: the musician's own answer, and nothing else. */
export type AttendanceResponseRequestDto =
  Schemas["AttendanceResponseRequestDto"];

/** The three answers a musician sends, as the wire names them. */
export type AttendanceResponse = AttendanceResponseRequestDto["response"];
/** The three marks a leader sends, as the wire names them; `PENDING` leaves the row unmarked. */
export type AttendanceMark = AttendanceMarkRequestDto["attendance"];

/**
 * Coordinates of a rehearsal location: the rehearsal `PGpoint`, not the item `Location`.
 *
 * Both axes are required. `x` is the **longitude** and `y` is the **latitude**, in decimal degrees;
 * "no coordinates" is an omitted `point` or `point: null`, never a wrapper around it.
 */
export type PGpoint = Schemas["PGpoint"];
export type RehearsalLocationRequestDto =
  Schemas["RehearsalLocationRequestDto"];
export type RehearsalLocationResponse = Schemas["RehearsalLocationResponse"];

export type PersonUpsertRequest = Schemas["PersonUpsertRequest"];
export type PersonResponseDto = Schemas["PersonResponseDto"];
/** One instrument the signed-in member plays, with the primary flag the profile paints. */
export type MemberProfileInstrument =
  Schemas["MemberProfileInstrumentResponse"];
/** One year of the signed-in member's rehearsal attendance. */
export type MemberAttendanceYear = Schemas["MemberAttendanceYearResponse"];
/** The signed-in member's own band profile (`GET /members/me/profile`). */
export type MemberProfileResponse = Schemas["MemberProfileResponse"];
/** The body of `PUT /members/me/profile`. */
export type SelfProfileRequest = Schemas["SelfProfileRequest"];
/** The answer of `PUT /members/me/photo`. */
export type MemberPhotoResponse = Schemas["MemberPhotoResponse"];
/** The body of `PUT /members/me/primary-instrument`. */
export type PrimaryInstrumentRequest = Schemas["PrimaryInstrumentRequest"];
/** The body of `PUT /members/me/played-instruments`. */
export type PlayedInstrumentsRequest = Schemas["PlayedInstrumentsRequest"];
export type PersonItemAssignmentRequest =
  Schemas["PersonItemAssignmentRequest"];
export type AssignmentResponse = Schemas["AssignmentResponse"];

export type ItemUpdateRequest = Schemas["ItemUpdateRequest"];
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
