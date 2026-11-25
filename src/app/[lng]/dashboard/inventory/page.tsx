import Inventory from "@/component/dashboard/Inventory";
import { inventoryRows } from "@/lib/dashboard/rows";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const rows = await inventoryRows(`/${lng}/dashboard/inventory`);

  return <Inventory rows={rows} />;
}
