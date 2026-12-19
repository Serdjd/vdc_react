import type { InventoryRow } from "@/component/dashboard/view";
import { type InventoryItemResponse, instantIso, items } from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";

/** Every item of the inventory as the list paints it, or `null` when the backend does not answer. */
export async function inventoryRows(
  next: string,
): Promise<InventoryRow[] | null> {
  return renderRead(
    async () => (await items(RENDER_SAFE)).map(toInventoryRow),
    next,
    "could not load the inventory",
  );
}

/** One backend row as a view model. */
export function toInventoryRow(item: InventoryItemResponse): InventoryRow {
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    type: inventoryType(item),
    category: item.category,
    status: item.status,
    location: item.location ?? null,
    brand: item.brand ?? null,
    size: item.size ?? null,
    tags: (item.tags ?? []).map((tag) => tag.name),
    tagIds: (item.tags ?? []).map((tag) => tag.id),
    holder: item.assignedTo ?? null,
    holderId: item.assignedToId ?? null,
    holderSince: instantIso(item.assignedAt),
  };
}

/**
 * Family an inventory row belongs to.
 *
 * The spec declares `InventoryItemResponse.itemType` as an open string, so the two families the
 * dashboard knows are recognised case-insensitively and anything else stays `other` instead of
 * being guessed into one of them. The uniform family travels as `costume`.
 */
export function inventoryType(
  item: InventoryItemResponse,
): "instrument" | "uniform" | "other" {
  const family = item.itemType?.toLowerCase();

  if (family === "instrument") return "instrument";
  // The backend answers `costume` for what this dashboard calls the uniform family; `uniform` is
  // accepted too so a rename on either side does not empty the tab again.
  if (family === "uniform" || family === "costume") return "uniform";

  return "other";
}
