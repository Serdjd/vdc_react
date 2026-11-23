import DashBoard from "@/component/dashboard/DashBoard";
import { currentUser } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";

/**
 * Dashboard shell. `GET /users/me` decorates it with the name of the logged in user; when the
 * backend cannot answer the shell still renders, because its figures are still placeholders.
 */
async function profileName(): Promise<string | undefined> {
  try {
    const user = await currentUser();
    return user?.name;
  } catch (error) {
    console.error(
      "[home] could not load the profile of the current session",
      error,
    );
    return undefined;
  }
}

export default async function Home() {
  return <DashBoard userName={await profileName()} />;
}
