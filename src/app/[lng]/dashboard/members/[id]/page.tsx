import { notFound } from "next/navigation";
import MemberDetail from "@/component/dashboard/MemberDetail";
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

  const member = await memberDetail(
    memberId,
    `/${lng}/dashboard/members/${id}`,
  );

  return <MemberDetail member={member} />;
}
