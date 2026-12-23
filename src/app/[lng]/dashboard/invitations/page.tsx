import Invitations from "@/component/dashboard/Invitations";
import { currentUser } from "@/lib/auth/actions";
import { invitationRows } from "@/lib/dashboard/invitations";

export const dynamic = "force-dynamic";

export default async function InvitationsPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/dashboard/invitations`;
  const canManage = await mayManageInvitations();

  if (!canManage) return <Invitations rows={null} canManage={false} />;

  const rows = await invitationRows(next);

  return <Invitations rows={rows} canManage />;
}

/** Only ADMIN and GROUP_LEADER may list or undo invitations: the backend refuses others. */
async function mayManageInvitations(): Promise<boolean> {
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
