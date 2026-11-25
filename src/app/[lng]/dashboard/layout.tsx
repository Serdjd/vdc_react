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
  const userName = await profileName();

  return <DashboardShell userName={userName}>{children}</DashboardShell>;
}

/** `GET /users/me` decorates the header with the name of the logged in user. */
async function profileName(): Promise<string | undefined> {
  try {
    const user = await currentUser();
    return user?.name;
  } catch (error) {
    console.error(
      "[dashboard] could not load the profile of the current session",
      error,
    );
    return undefined;
  }
}
