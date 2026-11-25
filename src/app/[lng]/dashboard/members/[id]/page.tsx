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
  const member = await memberDetail(memberId, next);

  // Read after the member on purpose: the form must offer the tags and played types the member
  // already has even when the catalog omits them, or the next save would drop them.
  const options = await memberFormOptions(
    next,
    member === null
      ? undefined
      : { tags: member.tagRefs, played: member.playedRefs },
  );

  return <MemberDetail member={member} options={options} />;
}
