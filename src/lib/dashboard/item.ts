import type {
  ItemDetailView,
  ItemHistoryRow,
} from "@/component/dashboard/view";
import {
  type ItemHistoryResponse,
  instantIso,
  item,
  itemHistory,
} from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";
import { toInventoryRow } from "./rows";

/**
 * One item with its physical history, or `null` when the backend does not answer.
 *
 * The history is a second request, so it degrades on its own: an item that exists still renders
 * when its history cannot be read.
 */
export async function itemDetail(
  id: number,
  next: string,
): Promise<ItemDetailView | null> {
  return renderRead(
    async () => {
      const [record, history] = await Promise.all([
        item(id, RENDER_SAFE),
        readHistory(id),
      ]);

      return {
        ...toInventoryRow(record),
        history: history.map(toHistoryRow),
        categoryRef: { id: record.categoryId, label: record.category },
        statusRef: { id: record.statusId, label: record.status },
        locationRef:
          record.locationId != null && record.location
            ? { id: record.locationId, label: record.location }
            : null,
        // The tags the item carries now, so the edit form offers them even when the tag catalog
        // omits them; without this the update would silently replace the list on save.
        tagRefs: (record.tags ?? []).map((tag) => ({
          id: tag.id,
          label: tag.name,
        })),
      };
    },
    next,
    `could not load item ${id}`,
  );
}

async function readHistory(id: number): Promise<ItemHistoryResponse[]> {
  try {
    return await itemHistory(id, RENDER_SAFE);
  } catch (error) {
    console.error(
      `[dashboard] could not load the history of item ${id}`,
      error,
    );
    return [];
  }
}

function toHistoryRow(entry: ItemHistoryResponse): ItemHistoryRow {
  return {
    id: entry.id,
    changedAt: instantIso(entry.changedAt) ?? "",
    action: entry.action,
    member: entry.memberName ?? null,
    location: entry.location ?? null,
    status: entry.status ?? null,
    note: entry.note ?? null,
  };
}
