import type { ProfileView } from "@/component/dashboard/view";
import { type MemberProfileResponse, ownProfile } from "@/lib/api";
import { RENDER_SAFE, renderRead } from "./reads";

/**
 * The signed-in member's own profile, or `null` when the backend cannot answer.
 *
 * The read runs during a render, so it never rotates the session; a session the backend rejects is
 * handed to the refresh route by `renderRead` instead of degrading to the unavailable state.
 */
export async function profileView(next: string): Promise<ProfileView | null> {
  return renderRead(
    async () => toProfileView(await ownProfile(RENDER_SAFE)),
    next,
    "could not load the profile",
  );
}

function toProfileView(profile: MemberProfileResponse): ProfileView {
  return {
    id: profile.id,
    fullName: profile.fullName,
    photoPath: profile.photoPath ?? null,
    section: profile.section,
    instruments: (profile.playedInstruments ?? []).map((instrument) => ({
      id: instrument.id,
      name: instrument.name,
      primary: instrument.primary,
    })),
    attendance: (profile.attendance ?? []).map((year) => ({
      year: year.year,
      convoked: year.convoked,
      confirmed: year.confirmed,
      denied: year.denied,
      attended: year.attended,
      missed: year.missed,
      noAnswer: year.noAnswer,
      unmarked: year.unmarked,
      confirmedButMissed: year.confirmedButMissed,
    })),
  };
}
