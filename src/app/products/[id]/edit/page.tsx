import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteProduct } from "@/app/actions";
import { DeleteButton } from "@/components/delete-button";
import { Header } from "@/components/header";
import { ProductForm } from "@/components/product-form";
import { FormSkeleton } from "@/components/skeleton";
import { getCategoryNames } from "@/lib/queries";
import { db, imageUrl } from "@/lib/supabase";
import type { Product } from "@/lib/types";

export default function EditProductPage({ params }: PageProps<"/products/[id]/edit">) {
  return (
    <Suspense fallback={<FormSkeleton fields={2} image />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/products/[id]/edit">, "params">) {
  const { id } = await params;
  const [{ data: product }, categories] = await Promise.all([
    db().from("products").select("id, name, image_path, category_id, categories(name)").eq("id", id).maybeSingle<Product>(),
    getCategoryNames(),
  ]);
  if (!product) notFound();

  return (
    <>
      <Header title="Sửa sản phẩm" back={`/products/${id}`} />
      <ProductForm
        product={{ id: product.id, name: product.name, category: product.categories?.name ?? "" }}
        imageUrl={imageUrl(product.image_path)}
        categories={categories}
      />
      <div className="px-4 pb-8">
        <DeleteButton
          action={deleteProduct.bind(null, product.id)}
          label="Xoá sản phẩm"
          confirmTitle="Xoá sản phẩm?"
          confirmText={`Xoá “${product.name}” và toàn bộ giá của nó?`}
        />
      </div>
    </>
  );
}
