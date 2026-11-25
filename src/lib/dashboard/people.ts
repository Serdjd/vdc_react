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
 * The assignment contract exposes the holder of an item as a name (`assignedTo`) and offers no
 * "items of this person" endpoint, so a member's items are the rows whose holder name matches. The
 * comparison ignores case and surrounding blanks; it cannot tell two members with the same name
 * apart, which is a limitation of the contract rather than of this mapping.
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

function itemsOf(
  member: PersonResponseDto,
  rows: InventoryRow[],
): InventoryRow[] {
  const name = member.fullName.trim().toLowerCase();

  return rows.filter((row) => (row.holder ?? "").trim().toLowerCase() === name);
}

function toMemberRow(
  member: PersonResponseDto,
  held: InventoryRow[],
): MemberRow {
  return {
    id: member.id,
    name: member.fullName,
    phone: member.phone ?? null,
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
