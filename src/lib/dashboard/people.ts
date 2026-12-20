import type {
  InventoryRow,
  MemberDetailView,
  MemberRow,
} from "@/component/dashboard/view";
import {
  type InventoryItemResponse,
  items,
  type PersonResponseDto,
  people,
  person,
} from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";
import { toInventoryRow } from "./rows";

/**
 * Members read their holdings from the inventory.
 *
 * The assignment contract exposes the holder of an item as an id (`assignedToId`) plus a name
 * (`assignedTo`) and offers no "items of this person" endpoint, so a member's items are the rows
 * whose holder id matches (`itemsOf`). A legacy backend that answers a holder name without the id
 * falls back to comparing names, ignoring case and surrounding blanks, so the member page keeps
 * working instead of showing nobody's items.
 */
export async function memberRows(next: string): Promise<MemberRow[] | null> {
  return renderRead(
    async () => {
      const [memberList, itemList] = await Promise.all([
        people(RENDER_SAFE),
        items(RENDER_SAFE),
      ]);

      return withHoldings(memberList, itemList);
    },
    next,
    "could not load the members",
  );
}

/** One member plus the items they hold, or `null` when the backend does not answer. */
export async function memberDetail(
  id: number,
  next: string,
): Promise<MemberDetailView | null> {
  return renderRead(
    async () => {
      const [record, itemList] = await Promise.all([
        person(id, RENDER_SAFE),
        items(RENDER_SAFE),
      ]);
      const held = itemsOf(record, itemList.map(toInventoryRow));

      return { ...toMemberRow(record, held), held };
    },
    next,
    `could not load member ${id}`,
  );
}

function withHoldings(
  memberList: PersonResponseDto[],
  itemList: InventoryItemResponse[],
): MemberRow[] {
  const rows = itemList.map(toInventoryRow);

  return memberList.map((member) => toMemberRow(member, itemsOf(member, rows)));
}

/**
 * The items of one member: by holder id when the backend sends it, by holder name when it does not.
 *
 * The id is authoritative even if the reported name differs, because two members can share a name.
 * The name comparison only runs when the row carries no id at all, which is what a backend without
 * `assignedToId` answers; a free item of the current backend has neither holder nor id.
 */
export function itemsOf(
  member: PersonResponseDto,
  rows: InventoryRow[],
): InventoryRow[] {
  const name = member.fullName.trim().toLowerCase();

  return rows.filter((row) => {
    if (row.holderId !== null) return row.holderId === member.id;

    return (row.holder ?? "").trim().toLowerCase() === name;
  });
}

function toMemberRow(
  member: PersonResponseDto,
  held: InventoryRow[],
): MemberRow {
  return {
    id: member.id,
    name: member.fullName,
    phone: member.phone ?? null,
    photoPath: member.photoPath ?? null,
    federated: member.federated,
    group: member.groupName,
    tags: (member.tags ?? []).map((tag) => tag.name),
    playedInstrumentTypes: (member.playedInstrumentTypes ?? []).map(
      (type) => type.name,
    ),
    tagRefs: (member.tags ?? []).map((tag) => ({
      id: tag.id,
      label: tag.name,
    })),
    playedRefs: (member.playedInstrumentTypes ?? []).map((type) => ({
      id: type.id,
      label: type.name,
    })),
    holds: {
      instruments: held.filter((row) => row.type === "instrument").length,
      uniforms: held.filter((row) => row.type === "uniform").length,
    },
  };
}
