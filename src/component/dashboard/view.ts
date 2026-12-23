/**
 * View models the dashboard renders.
 *
 * Deliberately free of API imports so the client components never pull in the server-only client,
 * and so a page hands the client exactly what it paints instead of a raw backend payload.
 */

export interface InventoryRow {
  id: number;
  code: string;
  name: string;
  /** Family the backend reports, normalised; anything else stays `other`. */
  type: "instrument" | "uniform" | "other";
  category: string;
  status: string;
  location: string | null;
  brand: string | null;
  size: string | null;
  tags: string[];
  /** Ids of `tags`, kept so an update can send the same list back instead of clearing it. */
  tagIds: number[];
  /** Name of the member holding the item, or `null` when it is in the storeroom. */
  holder: string | null;
  /**
   * Id of the member holding the item, as the backend's `assignedToId` reports it.
   *
   * `null` when the item is free, and also when a legacy backend answers a holder name without
   * the id: the detail then explains it cannot return the item and the member pages fall back to
   * matching the holder name.
   */
  holderId: number | null;
  /** ISO timestamp of the assignment. */
  holderSince: string | null;
}

/** One row of the physical history of an item. */
export interface ItemHistoryRow {
  id: number;
  /** ISO timestamp of the change. */
  changedAt: string;
  action: string;
  member: string | null;
  location: string | null;
  status: string | null;
  note: string | null;
}

/** An inventory row plus the history the detail page lists. */
export interface ItemDetailView extends InventoryRow {
  history: ItemHistoryRow[];
  /**
   * Ids of the associations the edit form must offer even when its catalog does not list them.
   *
   * The option lists come from the active (or admin) readers; an item can point at an entry that is
   * deactivated or that the backend did not return, and a select without that option would silently
   * replace it on save.
   */
  categoryRef: Reference;
  statusRef: Reference;
  locationRef: Reference | null;
  /**
   * Tags the item carries today, as the edit form must offer them.
   *
   * The tag catalog is read from the active (or admin) readers and can omit a tag the item already
   * has, so the current ones travel with the detail instead of being reconstructed from `tagIds`.
   */
  tagRefs: Reference[];
}

/** An association of a record: its backend id plus the label the record reports. */
export interface Reference {
  id: number;
  label: string;
}

/** How many items each family a member currently holds. */
export interface HeldCount {
  instruments: number;
  uniforms: number;
}

/** One member as the list paints it. */
export interface MemberRow {
  id: number;
  name: string;
  phone: string | null;
  /** Path the backend stores for the member photo, or `null` when there is none. */
  photoPath: string | null;
  federated: boolean;
  group: string;
  tags: string[];
  playedInstrumentTypes: string[];
  holds: HeldCount;
  /** Ids of the tags and played types the edit form must offer, even when its catalog omits them. */
  tagRefs: Reference[];
  playedRefs: Reference[];
}

/** A member plus the items they hold today and their rehearsal attendance. */
export interface MemberDetailView extends MemberRow {
  held: InventoryRow[];
  /**
   * One entry per year of rehearsal attendance, as the member profile reports it.
   *
   * `null` when the profile read failed: the detail then paints no statistics card, because an
   * empty list would claim the member was never convoked.
   */
  attendance: ProfileAttendanceView[] | null;
}

/** The four states an invitation can be in, as the backend derives them. */
export type InvitationRowStatus =
  | "PENDING"
  | "ACCEPTED"
  | "EXPIRED"
  | "REVOKED";

/**
 * One sent invitation as the invitations view paints it.
 *
 * The instants travel as the raw ISO strings the backend sends and are formatted by the component,
 * so a render never re-encodes what the contract already fixed.
 */
export interface InvitationRow {
  id: number;
  /** Email the invitation was sent to, or `null` when the backend does not report it. */
  email: string | null;
  /** Name of the invited section, or `null` when the invitation names no section. */
  section: string | null;
  status: InvitationRowStatus;
  /** Registration token the pending link carries. */
  token: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdBy: string;
}

/** One entry of an editable catalog. */
export interface CatalogEntryView {
  id: number;
  name: string;
  active: boolean;
  /** The backend refuses to deactivate a protected entry. */
  protected: boolean;
}

/** One editable catalog of the settings page. */
export interface CatalogSectionView {
  /** Identifier the server action uses to pick the endpoint. */
  id: string;
  entries: CatalogEntryView[];
  /** `false` when the backend did not answer for this catalog. */
  available: boolean;
  /** `false` when only the active entries could be read. */
  includesInactive: boolean;
}

/** One instrument or uniform category. */
export interface CategoryView {
  id: number;
  code: string;
  name: string;
  type: "INSTRUMENT" | "UNIFORM";
  active: boolean;
}

/** One group of members. */
export interface GroupView {
  id: number;
  name: string;
  active: boolean;
  leader: string | null;
  /** Person id of the group's leader, or `null` when it has none. */
  leaderPersonId: number | null;
}

/**
 * A member who can be appointed leader of their section: person, label and the section they belong
 * to, so each group's form offers only its own candidates.
 */
export interface LeaderCandidate {
  id: number;
  label: string;
  groupId: number;
}

/** One account as the admin-only accounts card paints it. */
export interface UserAccountView {
  id: number;
  name: string;
  email: string;
  role: "ADMIN" | "GROUP_LEADER" | "MUSICIAN";
  active: boolean;
}

/** Everything the settings page paints. */
export interface SettingsView {
  entryCatalogs: CatalogSectionView[];
  categories: CategoryView[];
  categoriesAvailable: boolean;
  categoriesIncludeInactive: boolean;
  groups: GroupView[];
  groupsAvailable: boolean;
  groupsIncludeInactive: boolean;
  /** Eligible leaders per group; `null` when the directory could not be read or was not requested. */
  leaderCandidates: LeaderCandidate[] | null;
  /** Every account the backend lists, or `null` when the read did not answer or was not requested. */
  users: UserAccountView[] | null;
}

/** One choice of a form: the backend id plus the label the UI shows. */
export interface Option {
  id: number;
  label: string;
  /**
   * The entry is deactivated in its catalog.
   *
   * An edit form still offers it, because the record may already point at it and dropping it from
   * the list would silently replace the value on save. A create form leaves it out.
   */
  inactive?: boolean;
}

/** A category option carries its family, because creating an item needs it. */
export interface CategoryOption extends Option {
  type: "INSTRUMENT" | "UNIFORM";
}

/** Label of an option, marked when the entry is deactivated. */
export function optionLabel(option: Option, inactiveSuffix: string): string {
  return option.inactive ? `${option.label} · ${inactiveSuffix}` : option.label;
}

/** Everything an item form needs to offer. Empty lists mean the read did not answer. */
export interface ItemFormOptions {
  categories: CategoryOption[];
  locations: Option[];
  statuses: Option[];
  members: Option[];
  tags: Option[];
}

/** Everything a member form needs to offer. Empty lists mean the read did not answer. */
export interface MemberFormOptions {
  groups: Option[];
  tags: Option[];
  playedInstrumentTypes: Option[];
}

/**
 * The lifecycle of a rehearsal, as the contract names it.
 *
 * The four values are the whole set the backend accepts; a state it sends that is not one of them is
 * reported as `SCHEDULED` (see `rehearsalState` in `@/lib/dashboard/rehearsals`), which is the face
 * that claims least.
 */
export type RehearsalState =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "FINALIZED"
  | "CANCELLED";

/**
 * The face the attendance panel shows.
 *
 * It is derived from the state and from what the roster carries, never chosen by the UI:
 * `preview` before the rehearsal (`SCHEDULED`, `CANCELLED`), `live` while it runs (`IN_PROGRESS`),
 * `after` when it is over and nobody recorded, and `done` when it is over and somebody did.
 */
export type RehearsalFace = "preview" | "live" | "after" | "done";

/** The musician's own answer to the convocation: one of the two acts of the sheet. */
export type RehearsalResponse = "INVITED" | "CONFIRMED" | "DENIED";

/**
 * What the leader recorded: the other act.
 *
 * `PENDING` is the explicit "no mark yet" of the wire, so an unmarked row is distinguishable from
 * a missed one. The two acts are separate fields on the wire and stay separate here.
 */
export type RehearsalMark = "PENDING" | "ATTENDED" | "MISSES";

/** One rehearsal as a day of the month grid paints it. */
export interface RehearsalAgendaEntry {
  id: number;
  title: string;
  /** Start time in the band's timezone, `hh:mm`. */
  time: string;
  state: RehearsalState;
  face: RehearsalFace;
  /**
   * The viewer's own answer to the convocation.
   *
   * `null` means the caller has no person row in this rehearsal: an organizer reading one they were
   * not convoked to. It is never a lost answer, because the mark is a different field.
   */
  response: RehearsalResponse | null;
  /** The viewer's own mark, `PENDING` while nobody has recorded theirs. */
  mark: RehearsalMark;
  /**
   * The rehearsal is `FINALIZED` and still `after`: finished, nobody recorded it.
   *
   * It comes from the list row's `attendanceRecorded`, so the month needs no detail read.
   */
  open: boolean;
}

/** One cell of the month grid. */
export interface RehearsalDayCell {
  /** `yyyy-mm-dd` in the band's timezone. */
  date: string;
  /** Day of the month the cell paints. */
  day: number;
  /** `false` for the leading and trailing days of the neighbouring months. */
  inMonth: boolean;
  today: boolean;
  rehearsals: RehearsalAgendaEntry[];
}

/** The figures of the month the agenda shows. */
export interface RehearsalAgendaCounters {
  total: number;
  scheduled: number;
  live: number;
  /** `FINALIZED` and still unrecorded. */
  after: number;
  /** `FINALIZED` and already recorded. */
  done: number;
  cancelled: number;
  /** `FINALIZED` rehearsals still `after`: the month's "sin cerrar" count. */
  open: number;
}

/** Everything the agenda screen paints. */
export interface RehearsalAgendaView {
  /** `yyyy-mm` of the month shown. */
  month: string;
  /** `yyyy-mm-dd` in the band's timezone. */
  today: string;
  cells: RehearsalDayCell[];
  counters: RehearsalAgendaCounters;
}

/**
 * Coordinates of a rehearsal venue, in the order a maps link takes them.
 *
 * The wire ships the point as `{x, y}` with `x` the **longitude** and `y` the **latitude**; the
 * swap happens once, in the data layer, so no screen repeats it and none can invert it.
 */
export interface RehearsalPoint {
  latitude: number;
  longitude: number;
}

/** The venue of a rehearsal: the catalog entry, with its coordinates when it has any. */
export interface RehearsalVenueView {
  id: number;
  name: string;
  point: RehearsalPoint | null;
}

/** One person of the attendance sheet, with the two acts kept apart. */
export interface RehearsalRosterRow {
  personId: number;
  name: string;
  /** The musician's own answer, always readable; `null` only for a value the contract does not name. */
  response: RehearsalResponse | null;
  mark: RehearsalMark;
}

/** The figures of the attendance panel. */
export interface RehearsalRosterCounters {
  convoked: number;
  /** Answered that they would come. */
  confirmed: number;
  /** Answered that they would not. */
  denied: number;
  /** Still `INVITED`: never answered. */
  unanswered: number;
  attended: number;
  missed: number;
  /** `attended + missed`: the rows the panel paints as recorded. */
  marked: number;
  unmarked: number;
}

/** Where the viewer of the sheet stands. */
export interface RehearsalViewerSituation {
  /** The caller has a person row in this rehearsal, so they are convoked. */
  convoked: boolean;
  /** The caller's own answer, or `null` when they are not convoked. */
  response: RehearsalResponse | null;
  /** The caller's own mark, or `null` when they are not convoked. */
  mark: RehearsalMark | null;
  /**
   * Whether the caller may record marks for the whole rehearsal.
   *
   * It is the rule `takeAttendance` enforces, as the session reads it: `ADMIN` on any rehearsal, a
   * `GROUP_LEADER` on the rehearsals that convoke their own group, and never a `MUSICIAN`.
   */
  mayMark: boolean;
}

/** One rehearsal as the detail panel paints it. */
export interface RehearsalDetailView {
  id: number;
  title: string;
  comment: string;
  /** ISO-8601 instant, as the backend stores it. */
  date: string;
  /** `HH:mm:ss`, as the backend stores it. */
  duration: string;
  state: RehearsalState;
  face: RehearsalFace;
  venue: RehearsalVenueView | null;
  /** The groups the convocation was made from. */
  groupIds: number[];
  roster: RehearsalRosterRow[];
  counters: RehearsalRosterCounters;
  viewer: RehearsalViewerSituation;
}

/** One row of the attendance sheet as the save reads it. */
export interface AttendanceSheetRow {
  personId: number;
  /**
   * The mark the row holds today as the wire names it (`PENDING`, `ATTENDED` or `MISSES`).
   *
   * It is sent back untouched when the leader changed nothing, and the save rejects a row whose
   * value it cannot express instead of dropping that person.
   */
  stored: string;
  /** The mark the leader chose, or `null` when they left the row as it was. */
  mark: RehearsalMark | null;
}

/** Everything a rehearsal form needs to offer. Empty lists mean the read did not answer. */
export interface RehearsalFormOptions {
  venues: Option[];
  groups: Option[];
}

/** What a rehearsal write reports about the convocation it left behind. */
export interface ConvocationRecount {
  /** Persons that belonged to a convoked group before and still do. */
  retained: number;
  /** Persons the write dropped, including those convoked by hand. */
  removed: number;
  /** Persons newly invited by the convoked groups. */
  invited: number;
}

/** One instrument the signed-in member plays, as the profile page paints it. */
export interface ProfileInstrumentView {
  id: number;
  name: string;
  primary: boolean;
}

/**
 * One year of rehearsal attendance, carrying only the figures the profile paints: how many
 * rehearsals convoked the member and how many they attended.
 */
export interface ProfileAttendanceView {
  year: number;
  convoked: number;
  attended: number;
}

/** What the profile page paints of the signed-in member: who they are, their instruments and attendance. */
export interface ProfileView {
  id: number;
  fullName: string;
  /** Path the backend stores for the member photo, or `null` when there is none. */
  photoPath: string | null;
  /** Phone of the member's person record, or `null` when there is none. */
  phone: string | null;
  /** Email of the member's account, or `null` when there is none. */
  email: string | null;
  section: string;
  /** The instruments the member plays, with the primary one flagged. */
  instruments: ProfileInstrumentView[];
  /**
   * What the instrument editor can offer: the active played-instrument catalog plus any
   * instrument the member still plays that the catalog no longer lists (marked inactive).
   */
  instrumentOptions: Option[];
  /** One entry per year, with only the figures the profile paints. */
  attendance: ProfileAttendanceView[];
}

/**
 * The initials the avatar paints, taken from the first two words of the name.
 *
 * «Sergio Doblado Muñoz» answers «SD» (name and first surname, the way the band names its members);
 * a single word answers its first letter, and a name without words answers nothing, so the avatar
 * shows the empty circle rather than an arbitrary glyph.
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => word[0] ?? "");

  return letters.join("").toUpperCase();
}

/** Formats an ISO timestamp for the current language, or returns it untouched when unreadable. */
export function formatDate(value: string, lng: string): string {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return value;

  return new Intl.DateTimeFormat(lng, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}
