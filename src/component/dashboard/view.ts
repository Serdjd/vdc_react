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
}

/** A member plus the items they hold today. */
export interface MemberDetailView extends MemberRow {
  held: InventoryRow[];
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
