import Inventory from "@/component/dashboard/Inventory";
import { itemFormOptions } from "@/lib/dashboard/options";
import { inventoryRows } from "@/lib/dashboard/rows";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const { lng } = await params;
  const next = `/${lng}/dashboard/inventory`;
  const [rows, options] = await Promise.all([
    inventoryRows(next),
    itemFormOptions(next),
  ]);

  return <Inventory rows={rows} options={options} />;
}
