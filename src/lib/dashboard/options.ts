import type {
  CategoryOption,
  ItemFormOptions,
  MemberFormOptions,
  Option,
  Reference,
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

/** A kept category also carries its family: the edit form filters categories by it. */
export interface CategoryReference extends Reference {
  type: "INSTRUMENT" | "UNIFORM";
}

/** Associations the item being edited must be able to keep. */
export interface ItemKeptValues {
  category?: CategoryReference;
  status?: Reference;
  location?: Reference | null;
  tags?: Reference[];
}

/** Associations the member being edited must be able to keep. */
export interface MemberKeptValues {
  tags?: Reference[];
  played?: Reference[];
}

export async function itemFormOptions(
  next: string,
  keep?: ItemKeptValues,
): Promise<ItemFormOptions> {
  const [categoryList, locationList, statusList, memberList, tagList] =
    await Promise.all([
      categoryEntries(next),
      catalogEntries(next, "locations", readLocations),
      catalogEntries(next, "statuses", readStatuses),
      renderRead(
        () => people(RENDER_SAFE),
        next,
        "could not read the members of the item form",
      ),
      catalogEntries(next, "tags", readTags),
    ]);

  return {
    categories: withKept(
      categoryList.map(toCategory),
      keep?.category ? [keep.category] : [],
    ),
    locations: withKept(
      locationList.map(toOption),
      keep?.location ? [keep.location] : [],
    ),
    statuses: withKept(
      statusList.map(toOption),
      keep?.status ? [keep.status] : [],
    ),
    members: (memberList ?? []).map((member) => ({
      id: member.id,
      label: member.fullName,
    })),
    tags: withKept(tagList.map(toOption), keep?.tags ?? []),
  };
}

/** The choices the member forms offer. */
export async function memberFormOptions(
  next: string,
  keep?: MemberKeptValues,
): Promise<MemberFormOptions> {
  const [groupList, tagList, playedList] = await Promise.all([
    groupEntries(next),
    catalogEntries(next, "tags", readTags),
    catalogEntries(next, "played-instrument-types", readPlayedInstrumentTypes),
  ]);

  return {
    groups: groupList.map(toOption),
    tags: withKept(tagList.map(toOption), keep?.tags ?? []),
    playedInstrumentTypes: withKept(
      playedList.map(toOption),
      keep?.played ?? [],
    ),
  };
}

/**
 * Adds the associations a record already has as marked-inactive options.
 *
 * This is what makes the active-only fallback safe: when the backend does not expose the admin
 * readers, the catalog can come back without the entry a record points at, and a form that cannot
 * offer it would replace it with whatever the user then picks. Marking the kept entry inactive
 * keeps it visible and selectable, and it never appears on a create form because a new record has
 * nothing to keep.
 */
function withKept<T extends Option>(options: T[], kept: Reference[]): T[] {
  const present = new Set(options.map((option) => option.id));
  const missing = kept
    .filter((reference) => !present.has(reference.id))
    .map(
      // Spread the reference: a kept category carries its family, which the item form filters by.
      (reference) => ({ ...reference, inactive: true }) as T,
    );

  return missing.length === 0 ? options : [...options, ...missing];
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
