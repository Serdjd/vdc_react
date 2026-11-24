import Members from "@/component/dashboard/Members";
import { memberRows } from "@/lib/dashboard/people";

export const dynamic = "force-dynamic";

export default async function MembersPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const rows = await memberRows(`/${lng}/dashboard/members`);

  return <Members rows={rows} />;
}
