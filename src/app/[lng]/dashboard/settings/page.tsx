import Settings from "@/component/dashboard/Settings";
import { settingsView } from "@/lib/dashboard/catalogs";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const view = await settingsView(`/${lng}/dashboard/settings`);

  return <Settings view={view} />;
}
