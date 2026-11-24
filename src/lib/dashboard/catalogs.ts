import type {
  CatalogEntryView,
  CatalogSectionView,
  CategoryView,
  GroupView,
  SettingsView,
} from "@/component/dashboard/view";
import {
  allCategories,
  allEntries,
  allGroups,
  type CatalogEntryResponse,
  type CategoryResponse,
  type GroupResponse,
  locations,
  playedInstrumentTypes,
  categories as readCategories,
  groups as readGroups,
  type SessionOptions,
  statuses,
  tags,
} from "@/lib/api";
import { quietRead, RENDER_SAFE, renderRead } from "./reads";

/**
 * The six catalogs of the settings page, each degrading on its own so one unreachable catalog does
 * not empty the page.
 *
 * The four entry catalogs are read through `GET /admin/catalogs/{catalog}` so a deactivated entry
 * stays visible and can be reactivated. That path takes the catalog name as a free string with no
 * enum in the spec, so the read falls back to the public endpoint (active entries only) when the
 * admin variant is not available; the section reports which of the two it got.
 */
interface EntryCatalog {
  id: string;
  read: (options: SessionOptions) => Promise<CatalogEntryResponse[]>;
  readAll: (options: SessionOptions) => Promise<CatalogEntryResponse[]>;
}

const ENTRY_CATALOGS: EntryCatalog[] = [
  {
    id: "locations",
    read: locations,
    readAll: (options) => allEntries("locations", options),
  },
  {
    id: "statuses",
    read: statuses,
    readAll: (options) => allEntries("statuses", options),
  },
  {
    id: "tags",
    read: tags,
    readAll: (options) => allEntries("tags", options),
  },
  {
    id: "played-instrument-types",
    read: playedInstrumentTypes,
    readAll: (options) => allEntries("played-instrument-types", options),
  },
];

/** Every catalog the settings page shows. */
export async function settingsView(next: string): Promise<SettingsView> {
  const [entryCatalogs, category, group] = await Promise.all([
    Promise.all(ENTRY_CATALOGS.map((catalog) => entrySection(catalog, next))),
    categorySection(next),
    groupSection(next),
  ]);

  return { entryCatalogs, ...category, ...group };
}

async function entrySection(
  catalog: EntryCatalog,
  next: string,
): Promise<CatalogSectionView> {
  const all = await quietRead(() => catalog.readAll(RENDER_SAFE), next);

  if (all) {
    return {
      id: catalog.id,
      entries: all.map(toEntry),
      available: true,
      includesInactive: true,
    };
  }

  const active = await renderRead(
    () => catalog.read(RENDER_SAFE),
    next,
    `could not read the ${catalog.id} catalog`,
  );

  return {
    id: catalog.id,
    entries: (active ?? []).map((entry) => toEntry({ ...entry, active: true })),
    available: active !== null,
    includesInactive: false,
  };
}

async function categorySection(next: string): Promise<{
  categories: CategoryView[];
  categoriesAvailable: boolean;
  categoriesIncludeInactive: boolean;
}> {
  const all = await quietRead(() => allCategories(RENDER_SAFE), next);

  if (all) {
    return {
      categories: all.map(toCategory),
      categoriesAvailable: true,
      categoriesIncludeInactive: true,
    };
  }

  const active = await renderRead(
    () => readCategories(RENDER_SAFE),
    next,
    "could not read the categories catalog",
  );

  return {
    categories: (active ?? []).map((category) =>
      toCategory({ ...category, active: true }),
    ),
    categoriesAvailable: active !== null,
    categoriesIncludeInactive: false,
  };
}

async function groupSection(next: string): Promise<{
  groups: GroupView[];
  groupsAvailable: boolean;
  groupsIncludeInactive: boolean;
}> {
  const all = await quietRead(() => allGroups(RENDER_SAFE), next);

  if (all)
    return {
      groups: all.map(toGroup),
      groupsAvailable: true,
      groupsIncludeInactive: true,
    };

  const active = await renderRead(
    () => readGroups(RENDER_SAFE),
    next,
    "could not read the groups catalog",
  );

  return {
    groups: (active ?? []).map(toGroup),
    groupsAvailable: active !== null,
    groupsIncludeInactive: false,
  };
}

function toEntry(entry: CatalogEntryResponse): CatalogEntryView {
  return {
    id: entry.id,
    name: entry.name,
    active: entry.active,
    protected: entry.protected,
  };
}

function toCategory(category: CategoryResponse): CategoryView {
  return {
    id: category.id,
    code: category.code,
    name: category.name,
    type: category.type,
    active: category.active,
  };
}

function toGroup(group: GroupResponse): GroupView {
  return {
    id: group.id,
    name: group.name,
    active: group.active,
    leader: group.leaderName ?? null,
  };
}
