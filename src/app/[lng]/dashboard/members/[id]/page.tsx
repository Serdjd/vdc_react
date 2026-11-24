import { notFound } from "next/navigation";
import MemberDetail from "@/component/dashboard/MemberDetail";
import { memberFormOptions } from "@/lib/dashboard/options";
import { memberDetail } from "@/lib/dashboard/people";

export const dynamic = "force-dynamic";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { lng, id } = await params;
  const memberId = Number(id);

  if (!Number.isInteger(memberId) || memberId <= 0) notFound();

  const next = `/${lng}/dashboard/members/${id}`;
  const [member, options] = await Promise.all([
    memberDetail(memberId, next),
    memberFormOptions(next),
  ]);

  return <MemberDetail member={member} options={options} />;
}
