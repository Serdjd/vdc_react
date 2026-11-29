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
  const detail = await itemDetail(itemId, next);

  // The options are read after the item so the form can offer the associations the item already
  // has even when its catalog does not list them, instead of replacing them on the next save.
  const options = await itemFormOptions(
    next,
    detail === null
      ? undefined
      : {
          category: {
            ...detail.categoryRef,
            // The edit form filters the categories by the family of the item, so the kept one
            // has to carry it too or it would be filtered out.
            type: detail.type === "uniform" ? "UNIFORM" : "INSTRUMENT",
          },
          status: detail.statusRef,
          location: detail.locationRef,
          tags: detail.tagRefs,
        },
  );

  return <ItemDetail detail={detail} options={options} />;
}
