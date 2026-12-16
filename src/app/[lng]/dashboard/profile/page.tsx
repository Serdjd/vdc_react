import Profile from "@/component/dashboard/Profile";
import { profileView } from "@/lib/dashboard/profile";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const profile = await profileView(`/${lng}/dashboard/profile`);

  return <Profile profile={profile} />;
}
