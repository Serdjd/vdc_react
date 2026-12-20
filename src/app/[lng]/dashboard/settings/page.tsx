import Settings from "@/component/dashboard/Settings";
import { currentUser } from "@/lib/auth/actions";
import { settingsView } from "@/lib/dashboard/catalogs";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/dashboard/settings`;
  const [view, canAdmin] = await Promise.all([settingsView(next), isAdmin()]);

  return <Settings view={view} canAdmin={canAdmin} />;
}

/** Only ADMIN sees the accounts list and appoints section leaders: the backend refuses others. */
async function isAdmin(): Promise<boolean> {
  try {
    const user = await currentUser();
    return user?.role === "ADMIN";
  } catch (error) {
    console.error(
      "[dashboard] could not read the role of the current session",
      error,
    );
    return false;
  }
}
