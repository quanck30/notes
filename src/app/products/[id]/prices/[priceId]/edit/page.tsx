import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deletePrice } from "@/app/actions";
import { DeleteButton } from "@/components/delete-button";
import { Header } from "@/components/header";
import { PriceForm } from "@/components/price-form";
import { FormSkeleton } from "@/components/skeleton";
import { getStores } from "@/lib/queries";
import { db } from "@/lib/supabase";
import type { Price } from "@/lib/types";

type Props = PageProps<"/products/[id]/prices/[priceId]/edit">;

export default function EditPricePage({ params }: Props) {
  return (
    <Suspense fallback={<FormSkeleton fields={5} />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { id, priceId } = await params;
  const [{ data: price }, stores] = await Promise.all([
    db()
      .from("prices")
      .select("id, price, on_sale, original_price, sale_until, url, note, updated_at, stores(id, name, address)")
      .eq("id", priceId)
      .eq("product_id", id)
      .maybeSingle<Price>(),
    getStores(),
  ]);
  if (!price) notFound();

  return (
    <>
      <Header title={`Sửa giá · ${price.stores.name}`} back={`/products/${id}`} />
      <PriceForm productId={Number(id)} price={price} stores={stores} />
      <div className="px-4 pb-8">
        <DeleteButton
          action={deletePrice.bind(null, price.id, Number(id))}
          label="Xoá giá ở cửa hàng này"
          confirmTitle="Xoá giá?"
          confirmText={`Xoá giá ở “${price.stores.name}”?`}
        />
      </div>
    </>
  );
}
