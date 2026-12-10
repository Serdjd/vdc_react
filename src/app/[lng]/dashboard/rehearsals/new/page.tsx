import RehearsalForm from "@/component/dashboard/RehearsalForm";
import { rehearsalFormOptions } from "@/lib/dashboard/rehearsals";

export const dynamic = "force-dynamic";

/**
 * The create screen of a rehearsal.
 *
 * A thin server wrapper: it reads the catalog the form offers (rehearsal venues and groups) and
 * hands the client component the form it can paint. The write itself is the shared
 * `rehearsalAction`, which the form calls with `operation=create`.
 */
export default async function NewRehearsalPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/dashboard/rehearsals/new`;
  const options = await rehearsalFormOptions(next);

  return <RehearsalForm options={options} />;
}
