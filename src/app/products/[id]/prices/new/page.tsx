import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { PriceForm } from "@/components/price-form";
import { FormSkeleton } from "@/components/skeleton";
import { getStores } from "@/lib/queries";
import { db } from "@/lib/supabase";

export default function NewPricePage({ params }: PageProps<"/products/[id]/prices/new">) {
  return (
    <Suspense fallback={<FormSkeleton fields={5} />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/products/[id]/prices/new">, "params">) {
  const { id } = await params;
  const [{ data: product }, stores] = await Promise.all([
    db().from("products").select("id, name").eq("id", id).maybeSingle(),
    getStores(),
  ]);
  if (!product) notFound();

  return (
    <>
      <Header title={`Thêm giá · ${product.name}`} back={`/products/${id}`} />
      <PriceForm productId={product.id} stores={stores} />
    </>
  );
}
