import type {
  AssignmentSummary,
  DashboardSummary,
} from "@/component/dashboard/summary";
import {
  type InventoryItemResponse,
  instantIso,
  instantMillis,
  items,
  type PersonResponseDto,
  people,
} from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";

const RECENT_ASSIGNMENTS = 5;

/** The figures and the recent assignments the overview shows, or `null` when they are unavailable. */
export async function overviewSummary(
  next: string,
): Promise<DashboardSummary | null> {
  return renderRead(
    async () => {
      const [itemList, memberList] = await Promise.all([
        items(RENDER_SAFE),
        people(RENDER_SAFE),
      ]);

      return buildSummary(
        itemList.filter((item) => inventoryFamily(item) === "instrument"),
        itemList.filter((item) => inventoryFamily(item) === "uniform"),
        memberList,
      );
    },
    next,
    "could not load the overview",
  );
}

function buildSummary(
  instrumentList: InventoryItemResponse[],
  uniformList: InventoryItemResponse[],
  memberList: PersonResponseDto[],
): DashboardSummary {
  return {
    instruments: {
      total: instrumentList.length,
      assigned: countAssigned(instrumentList),
    },
    uniforms: {
      total: uniformList.length,
      assigned: countAssigned(uniformList),
    },
    members: {
      total: memberList.length,
      federated: memberList.filter((member) => member.federated).length,
    },
    assignments: recentAssignments(instrumentList, uniformList),
  };
}

/**
 * Family an inventory row belongs to.
 *
 * The spec declares `InventoryItemResponse.itemType` as an open string, so the two totals the
 * dashboard shows are recognised case-insensitively and anything else is left out rather than
 * guessed into one of them.
 */
function inventoryFamily(
  item: InventoryItemResponse,
): "instrument" | "uniform" | "other" {
  const family = item.itemType?.toLowerCase();

  if (family === "instrument") return "instrument";
  if (family === "uniform") return "uniform";

  return "other";
}

/**
 * An item is out of the storeroom when the backend fills `assignedTo` and the assignment carries a
 * readable `Instant`.
 */
function isAssigned(item: InventoryItemResponse): boolean {
  return Boolean(item.assignedTo) && instantMillis(item.assignedAt) !== null;
}

function countAssigned(items: InventoryItemResponse[]): number {
  return items.filter(isAssigned).length;
}

function assignedAt(item: InventoryItemResponse): string | null {
  return instantIso(item.assignedAt);
}

function recentAssignments(
  instrumentList: InventoryItemResponse[],
  uniformList: InventoryItemResponse[],
): AssignmentSummary[] {
  const rows: AssignmentSummary[] = [];

  for (const item of instrumentList) {
    const row = toAssignment(item, "instrument");
    if (row) rows.push(row);
  }
  for (const item of uniformList) {
    const row = toAssignment(item, "uniform");
    if (row) rows.push(row);
  }

  return rows
    .sort(
      (left, right) => instantOf(right.assignedAt) - instantOf(left.assignedAt),
    )
    .slice(0, RECENT_ASSIGNMENTS);
}

/**
 * ISO timestamps are not safe to sort as text: `2026-11-20T10:00:00.5Z` follows
 * `2026-11-20T10:00:00Z` in time but precedes it as a string, because `.` sorts before `Z`.
 */
function instantOf(value: string): number {
  const parsed = Date.parse(value);

  return Number.isNaN(parsed) ? 0 : parsed;
}

function toAssignment(
  item: InventoryItemResponse,
  itemType: "instrument" | "uniform",
): AssignmentSummary | null {
  const assignedNow = assignedAt(item);

  if (!item.assignedTo || assignedNow === null) return null;

  return {
    key: `${itemType}-${item.id}`,
    musician: item.assignedTo,
    item: `${item.name} · ${item.code}`,
    category: item.category,
    status: item.status,
    assignedAt: assignedNow,
  };
}
