import { notFound } from "next/navigation";
import RehearsalActions from "@/component/dashboard/RehearsalActions";
import RehearsalSheet from "@/component/dashboard/RehearsalSheet";
import {
  rehearsalCandidates,
  rehearsalDetail,
} from "@/lib/dashboard/rehearsals";

export const dynamic = "force-dynamic";

export default async function RehearsalDetailPage({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { lng, id } = await params;
  const rehearsalId = Number(id);

  if (!Number.isInteger(rehearsalId) || rehearsalId <= 0) notFound();

  const next = `/${lng}/dashboard/rehearsals/${id}`;
  const detail = await rehearsalDetail(rehearsalId, next);

  // The persons that can still be convoked are only needed by the leader's sheet, so the read is
  // skipped for everybody else instead of being paid for and thrown away.
  const candidates = detail?.viewer.mayMark
    ? await rehearsalCandidates(rehearsalId, next)
    : null;

  // A read that could not answer is the sheet's own empty treatment, the same way the item detail
  // renders `dashboard.detail.unavailable` instead of failing the page.
  return (
    <div className="flex flex-col gap-6">
      <RehearsalSheet detail={detail} backLink />
      <RehearsalActions detail={detail} candidates={candidates} />
    </div>
  );
}
