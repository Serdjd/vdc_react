import type { Option, ProfileView } from "@/component/dashboard/view";
import {
  type CatalogEntryResponse,
  type MemberProfileResponse,
  ownProfile,
  person,
  playedInstrumentTypes,
} from "@/lib/api";
import { quietRead, RENDER_SAFE, renderRead } from "./reads";

/**
 * The signed-in member's own profile, or `null` when the backend cannot answer.
 *
 * The read runs during a render, so it never rotates the session; a session the backend rejects is
 * handed to the refresh route by `renderRead` instead of degrading to the unavailable state.
 *
 * The instrument catalog is read beside the profile for the editor. It uses the active catalog
 * reader and degrades to an empty list, because the editor still has the instruments the member
 * already plays and can render without the rest of the catalog. The person record is read for the
 * phone and degrades to `null` for the same reason: the profile still renders without it.
 */
export async function profileView(next: string): Promise<ProfileView | null> {
  return renderRead(
    async () => {
      const profile = await ownProfile(RENDER_SAFE);
      const [catalog, record] = await Promise.all([
        quietRead(() => playedInstrumentTypes(RENDER_SAFE), next),
        quietRead(() => person(profile.id, RENDER_SAFE), next),
      ]);

      return toProfileView(profile, catalog ?? [], record ?? null);
    },
    next,
    "could not load the profile",
  );
}

function toProfileView(
  profile: MemberProfileResponse,
  catalog: CatalogEntryResponse[],
  record: { phone?: string | null } | null,
): ProfileView {
  const instruments = (profile.playedInstruments ?? []).map((instrument) => ({
    id: instrument.id,
    name: instrument.name,
    primary: instrument.primary,
  }));

  return {
    id: profile.id,
    fullName: profile.fullName,
    photoPath: profile.photoPath ?? null,
    phone: record?.phone ?? null,
    email: profile.email ?? null,
    section: profile.section,
    instruments,
    instrumentOptions: instrumentOptions(catalog, instruments),
    attendance: (profile.attendance ?? []).map((year) => ({
      year: year.year,
      convoked: year.convoked,
      attended: year.attended,
    })),
  };
}

/**
 * The catalog choices, extended with any instrument the member plays that the active catalog no
 * longer lists, marked inactive so the editor keeps it visible and selectable.
 */
function instrumentOptions(
  catalog: CatalogEntryResponse[],
  instruments: { id: number; name: string }[],
): Option[] {
  const options: Option[] = catalog.map((entry) => ({
    id: entry.id,
    label: entry.name,
    ...(entry.active ? {} : { inactive: true }),
  }));

  const present = new Set(options.map((option) => option.id));

  for (const instrument of instruments) {
    if (present.has(instrument.id)) continue;

    options.push({
      id: instrument.id,
      label: instrument.name,
      inactive: true,
    });
    present.add(instrument.id);
  }

  return options;
}
