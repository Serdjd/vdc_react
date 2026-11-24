import Overview from "@/component/dashboard/Overview";
import { overviewSummary } from "@/lib/dashboard/summary";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const summary = await overviewSummary(`/${lng}/dashboard`);

  return <Overview summary={summary} />;
}
