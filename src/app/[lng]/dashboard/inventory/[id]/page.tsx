import { notFound } from "next/navigation";
import ItemDetail from "@/component/dashboard/ItemDetail";
import { itemDetail } from "@/lib/dashboard/item";
import { itemFormOptions } from "@/lib/dashboard/options";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { lng, id } = await params;
  const itemId = Number(id);

  if (!Number.isInteger(itemId) || itemId <= 0) notFound();

  const next = `/${lng}/dashboard/inventory/${id}`;
  const [detail, options] = await Promise.all([
    itemDetail(itemId, next),
    itemFormOptions(next),
  ]);

  return <ItemDetail detail={detail} options={options} />;
}
