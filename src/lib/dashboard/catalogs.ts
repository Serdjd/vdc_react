import type {
  CatalogEntryView,
  CatalogSectionView,
  CategoryView,
  GroupView,
  LeaderCandidate,
  SettingsView,
  UserAccountView,
} from "@/component/dashboard/view";
import {
  allCategories,
  allEntries,
  allGroups,
  allUsers,
  type CatalogEntryResponse,
  type CategoryResponse,
  type GroupResponse,
  locations,
  type PersonResponseDto,
  people,
  playedInstrumentTypes,
  categories as readCategories,
  groups as readGroups,
  type SessionOptions,
  statuses,
  tags,
  type UserProfileResponse,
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

/** Every catalog the settings page shows, plus the admin-only directory when requested. */
export async function settingsView(
  next: string,
  { includeDirectory }: { includeDirectory: boolean },
): Promise<SettingsView> {
  const [entryCatalogs, category, group, directory] = await Promise.all([
    Promise.all(ENTRY_CATALOGS.map((catalog) => entrySection(catalog, next))),
    categorySection(next),
    groupSection(next),
    includeDirectory
      ? directorySection(next)
      : Promise.resolve({ leaderCandidates: null, users: null }),
  ]);

  return { entryCatalogs, ...category, ...group, ...directory };
}

/**
 * The staff list and the members that can lead a section, from the two directory readers.
 *
 * Only an admin asks for this section, and the page skips the read entirely for everyone else so
 * neither account names nor emails reach a non-admin render.
 *
 * The accounts list and the candidates both degrade to `null` when their read did not answer, so
 * the cards can say they could not read the directory instead of claiming it is empty. A leader
 * candidate is an account of role MUSICIAN linked to a member; the member's section chooses which
 * group's form offers them.
 */
async function directorySection(next: string): Promise<{
  leaderCandidates: LeaderCandidate[] | null;
  users: UserAccountView[] | null;
}> {
  const [members, accounts] = await Promise.all([
    quietRead(() => people(RENDER_SAFE), next),
    quietRead(() => allUsers(RENDER_SAFE), next),
  ]);

  return {
    leaderCandidates:
      members === null || accounts === null
        ? null
        : leaderCandidatesOf(members, accounts),
    users: accounts === null ? null : accounts.map(toUserAccount),
  };
}

function toUserAccount(user: UserProfileResponse): UserAccountView {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

/** Joins the members with their user accounts by person id; only a MUSICIAN can be appointed. */
function leaderCandidatesOf(
  members: PersonResponseDto[],
  users: UserProfileResponse[],
): LeaderCandidate[] {
  const musicians = new Set<number>();

  for (const user of users) {
    if (user.role === "MUSICIAN" && user.personId != null) {
      musicians.add(user.personId);
    }
  }

  return members
    .filter((member) => musicians.has(member.id))
    .map((member) => ({
      id: member.id,
      label: member.fullName,
      groupId: member.groupId,
    }));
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
    leaderPersonId: group.leaderPersonId ?? null,
  };
}
