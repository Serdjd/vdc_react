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
  federated: boolean;
  group: string;
  tags: string[];
  playedInstrumentTypes: string[];
  holds: HeldCount;
  /** Ids of the tags and played types the edit form must offer, even when its catalog omits them. */
  tagRefs: Reference[];
  playedRefs: Reference[];
}

/** A member plus the items they hold today. */
export interface MemberDetailView extends MemberRow {
  held: InventoryRow[];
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
