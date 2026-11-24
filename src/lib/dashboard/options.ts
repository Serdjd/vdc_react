import type {
  CategoryOption,
  ItemFormOptions,
  MemberFormOptions,
  Option,
} from "@/component/dashboard/view";
import {
  allCategories,
  allEntries,
  allGroups,
  people,
  categories as readCategories,
  groups as readGroups,
  locations as readLocations,
  playedInstrumentTypes as readPlayedInstrumentTypes,
  statuses as readStatuses,
  tags as readTags,
  type SessionOptions,
} from "@/lib/api";
import { quietRead, RENDER_SAFE, renderRead } from "./reads";

/**
 * The choices the dashboard forms offer, read from the backend.
 *
 * Deactivated entries are included and marked, because a form that only offers active values cannot
 * keep the value a record already has: an item in a deactivated category, or a member tagged with a
 * deactivated tag, would silently lose it on the next save. Each form decides whether an inactive
 * entry is offered for a new record; an edit always shows the current one.
 *
 * A list that cannot be read comes back empty, and the member form then keeps the values it cannot
 * show instead of overwriting them (see `member-action.ts`).
 */
interface Entry {
  id: number;
  name: string;
  active: boolean;
}

export async function itemFormOptions(next: string): Promise<ItemFormOptions> {
  const [categoryList, locationList, statusList, memberList] =
    await Promise.all([
      categoryEntries(next),
      catalogEntries(next, "locations", readLocations),
      catalogEntries(next, "statuses", readStatuses),
      renderRead(
        () => people(RENDER_SAFE),
        next,
        "could not read the members of the item form",
      ),
    ]);

  return {
    categories: categoryList.map(toCategory),
    locations: locationList.map(toOption),
    statuses: statusList.map(toOption),
    members: (memberList ?? []).map((member) => ({
      id: member.id,
      label: member.fullName,
    })),
  };
}

/** The choices the member forms offer. */
export async function memberFormOptions(
  next: string,
): Promise<MemberFormOptions> {
  const [groupList, tagList, playedList] = await Promise.all([
    groupEntries(next),
    catalogEntries(next, "tags", readTags),
    catalogEntries(next, "played-instrument-types", readPlayedInstrumentTypes),
  ]);

  return {
    groups: groupList.map(toOption),
    tags: tagList.map(toOption),
    playedInstrumentTypes: playedList.map(toOption),
  };
}

/**
 * One editable catalog: the admin reader first so deactivated entries come back, the public one
 * (active only) when the backend does not expose the admin path.
 */
async function catalogEntries(
  next: string,
  catalog: string,
  fallback: (options: SessionOptions) => Promise<Entry[]>,
): Promise<Entry[]> {
  const all = await quietRead(() => allEntries(catalog, RENDER_SAFE), next);

  if (all) return all;

  const active = await renderRead(
    () => fallback(RENDER_SAFE),
    next,
    `could not read the ${catalog} list`,
  );

  return (active ?? []).map((entry) => ({ ...entry, active: true }));
}

interface CategoryEntry extends Entry {
  type: "INSTRUMENT" | "UNIFORM";
}

async function categoryEntries(next: string): Promise<CategoryEntry[]> {
  const all = await quietRead(() => allCategories(RENDER_SAFE), next);

  if (all) return all;

  const active = await renderRead(
    () => readCategories(RENDER_SAFE),
    next,
    "could not read the categories of the item form",
  );

  return (active ?? []).map((entry) => ({ ...entry, active: true }));
}

async function groupEntries(next: string): Promise<Entry[]> {
  const all = await quietRead(() => allGroups(RENDER_SAFE), next);

  if (all) return all;

  const active = await renderRead(
    () => readGroups(RENDER_SAFE),
    next,
    "could not read the groups of the member form",
  );

  return (active ?? []).map((entry) => ({ ...entry, active: true }));
}

function toOption(entry: Entry): Option {
  return { id: entry.id, label: entry.name, inactive: !entry.active };
}

function toCategory(entry: CategoryEntry): CategoryOption {
  return {
    id: entry.id,
    label: entry.name,
    type: entry.type,
    inactive: !entry.active,
  };
}
