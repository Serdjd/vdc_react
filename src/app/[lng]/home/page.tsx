import { redirect } from "next/navigation";
import DashBoard from "@/component/dashboard/DashBoard";
import type {
  AssignmentSummary,
  DashboardSummary,
} from "@/component/dashboard/summary";
import {
  type InventoryItemResponse,
  isApiError,
  items,
  type PersonResponseDto,
  people,
} from "@/lib/api";
import { currentUser } from "@/lib/auth/actions";
import { sessionRefreshPath } from "@/lib/auth/refresh";
import { refreshWasAttempted } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const RECENT_ASSIGNMENTS = 5;

/**
 * Every read below runs during a render, where Next refuses cookie writes, so none of them may
 * rotate the session: a rotation there would invalidate the refresh token the browser keeps.
 */
const RENDER_SAFE = { mayRotateSession: false } as const;

/**
 * Dashboard shell fed by the real inventory endpoints.
 *
 * Both readers below degrade instead of failing the render: the backend may be unreachable or
 * unconfigured, and the page still has to open. A rejected session is the one case that does not
 * degrade: the render cannot rotate cookies, so it hands the browser to the refresh route with
 * this page as the destination.
 */
export default async function Home({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/home`;
  const [userName, summary] = await Promise.all([
    profileName(),
    dashboardSummary(next),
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
async function dashboardSummary(
  next: string,
): Promise<DashboardSummary | null> {
  try {
    const [itemList, memberList] = await Promise.all([
      items(RENDER_SAFE),
      people(RENDER_SAFE),
    ]);

    return buildSummary(
      itemList.filter((item) => inventoryFamily(item) === "instrument"),
      itemList.filter((item) => inventoryFamily(item) === "uniform"),
      memberList,
    );
  } catch (error) {
    if (
      isApiError(error) &&
      error.isUnauthorized &&
      !(await refreshWasAttempted())
    ) {
      redirect(sessionRefreshPath(next));
    }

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
