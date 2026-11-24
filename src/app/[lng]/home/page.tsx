import { redirect } from "next/navigation";

/**
 * The dashboard replaced this route. `src/proxy.ts` already sends a visitor here to the dashboard,
 * so this page only covers a render that reaches it another way.
 */
export default async function LegacyHome({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;

  redirect(`/${lng}/dashboard`);
}
