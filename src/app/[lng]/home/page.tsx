import DashBoard from "@/component/dashboard/DashBoard";
import type {
  AssignmentSummary,
  DashboardSummary,
} from "@/component/dashboard/summary";
import type { InventoryItemResponse, PersonResponseDto } from "@/lib/api";
import { instruments, people, uniforms } from "@/lib/api";
import { currentUser } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

const RECENT_ASSIGNMENTS = 5;

/**
 * Dashboard shell fed by the real inventory endpoints.
 *
 * Both readers below degrade instead of failing the render: the backend may be unreachable or
 * unconfigured, and the page still has to open.
 */
export default async function Home() {
  const [userName, summary] = await Promise.all([
    profileName(),
    dashboardSummary(),
  ]);

  return <DashBoard userName={userName} summary={summary} />;
}

/** `GET /users/me` decorates the shell with the name of the logged in user. */
async function profileName(): Promise<string | undefined> {
  try {
    const user = await currentUser();
    return user?.name;
  } catch (error) {
    console.error(
      "[home] could not load the profile of the current session",
      error,
    );
    return undefined;
  }
}

/** Reads the inventory through the typed client; `null` means the figures are not available. */
async function dashboardSummary(): Promise<DashboardSummary | null> {
  try {
    const [instrumentList, uniformList, memberList] = await Promise.all([
      instruments(),
      uniforms(),
      people(),
    ]);

    return buildSummary(instrumentList, uniformList, memberList);
  } catch (error) {
    console.error("[home] could not load the inventory overview", error);
    return null;
  }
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
 * An item is out of the storeroom when the backend fills `assignedTo`; `assignedAt` carries an
 * `Instant`, which the generated schema cannot type, so it is read defensively.
 */
function isAssigned(item: InventoryItemResponse): boolean {
  return Boolean(item.assignedTo) && assignedAt(item) !== null;
}

function countAssigned(items: InventoryItemResponse[]): number {
  return items.filter(isAssigned).length;
}

function assignedAt(item: InventoryItemResponse): string | null {
  const value: unknown = item.assignedAt;

  return typeof value === "string" && value.length > 0 ? value : null;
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
    .sort((left, right) => right.assignedAt.localeCompare(left.assignedAt))
    .slice(0, RECENT_ASSIGNMENTS);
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
