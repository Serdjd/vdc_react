import Members from "@/component/dashboard/Members";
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
  const [rows, options] = await Promise.all([
    memberRows(next),
    memberFormOptions(next),
  ]);

  return <Members rows={rows} options={options} />;
}
