import type {
  CategoryOption,
  ItemFormOptions,
  MemberFormOptions,
  Option,
} from "@/component/dashboard/view";
import {
  categories,
  groups,
  locations,
  people,
  playedInstrumentTypes,
  statuses,
  tags,
} from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";

/**
 * The choices the dashboard forms offer, read from the backend.
 *
 * A list that cannot be read comes back empty: the form still renders and the fields that depend on
 * that catalog are simply not offered, which is better than failing the whole page over a reference
 * list. Only a rejected session redirects, through `renderRead`.
 */
export async function itemFormOptions(next: string): Promise<ItemFormOptions> {
  const [categoryList, locationList, statusList, memberList] =
    await Promise.all([
      renderRead(
        () => categories(RENDER_SAFE),
        next,
        "could not read the categories of the item form",
      ),
      renderRead(
        () => locations(RENDER_SAFE),
        next,
        "could not read the locations of the item form",
      ),
      renderRead(
        () => statuses(RENDER_SAFE),
        next,
        "could not read the statuses of the item form",
      ),
      renderRead(
        () => people(RENDER_SAFE),
        next,
        "could not read the members of the item form",
      ),
    ]);

  return {
    categories: (categoryList ?? []).filter(isActive).map(toCategory),
    locations: (locationList ?? []).filter(isActive).map(toOption),
    statuses: (statusList ?? []).filter(isActive).map(toOption),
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
    renderRead(
      () => groups(RENDER_SAFE),
      next,
      "could not read the groups of the member form",
    ),
    renderRead(
      () => tags(RENDER_SAFE),
      next,
      "could not read the tags of the member form",
    ),
    renderRead(
      () => playedInstrumentTypes(RENDER_SAFE),
      next,
      "could not read the played instrument types of the member form",
    ),
  ]);

  return {
    groups: (groupList ?? []).filter(isActive).map(toOption),
    tags: (tagList ?? []).filter(isActive).map(toOption),
    playedInstrumentTypes: (playedList ?? []).filter(isActive).map(toOption),
  };
}

function isActive(entry: { active: boolean }): boolean {
  return entry.active;
}

function toOption(entry: { id: number; name: string }): Option {
  return { id: entry.id, label: entry.name };
}

function toCategory(entry: {
  id: number;
  name: string;
  type: "INSTRUMENT" | "UNIFORM";
}): CategoryOption {
  return { id: entry.id, label: entry.name, type: entry.type };
}
