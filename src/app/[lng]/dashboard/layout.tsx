import DashboardShell from "@/component/dashboard/DashboardShell";
import { currentUser } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

/**
 * Frame of the dashboard tree.
 *
 * The profile read only decorates the header, so a backend that does not answer leaves the name
 * out instead of failing the render.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userName, canManageInvitations } = await sessionProfile();

  return (
    <DashboardShell
      userName={userName}
      canManageInvitations={canManageInvitations}
    >
      {children}
    </DashboardShell>
  );
}

/**
 * `GET /users/me` decorates the header with the name of the logged in user and decides whether
 * the invitations destination is shown: only ADMIN and GROUP_LEADER may manage invitations.
 */
async function sessionProfile(): Promise<{
  userName?: string;
  canManageInvitations: boolean;
}> {
  try {
    const user = await currentUser();

    return {
      userName: user?.name,
      canManageInvitations:
        user?.role === "ADMIN" || user?.role === "GROUP_LEADER",
    };
  } catch (error) {
    console.error(
      "[dashboard] could not load the profile of the current session",
      error,
    );
    return { canManageInvitations: false };
  }
}
