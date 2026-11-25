import { notFound } from "next/navigation";
import ItemDetail from "@/component/dashboard/ItemDetail";
import { itemDetail } from "@/lib/dashboard/item";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ lng: string; id: string }>;
}) {
  const { lng, id } = await params;
  const itemId = Number(id);

  if (!Number.isInteger(itemId) || itemId <= 0) notFound();

  const detail = await itemDetail(itemId, `/${lng}/dashboard/inventory/${id}`);

  return <ItemDetail detail={detail} />;
}
