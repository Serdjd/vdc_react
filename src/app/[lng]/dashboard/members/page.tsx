import Members from "@/component/dashboard/Members";
import { currentUser } from "@/lib/auth/actions";
import { memberFormOptions } from "@/lib/dashboard/options";
import { memberRows } from "@/lib/dashboard/people";

export const dynamic = "force-dynamic";

export default async function MembersPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/dashboard/members`;
  const [rows, options, canInvite] = await Promise.all([
    memberRows(next),
    memberFormOptions(next),
    mayInvite(),
  ]);

  return <Members rows={rows} options={options} canInvite={canInvite} />;
}

/** Only ADMIN and GROUP_LEADER may invite: the backend refuses anyone else with a 403. */
async function mayInvite(): Promise<boolean> {
  try {
    const user = await currentUser();
    return user?.role === "ADMIN" || user?.role === "GROUP_LEADER";
  } catch (error) {
    console.error(
      "[dashboard] could not read the role of the current session",
      error,
    );
    return false;
  }
}
