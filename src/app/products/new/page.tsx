import { Suspense } from "react";
import { Header } from "@/components/header";
import { ProductForm } from "@/components/product-form";
import { FormSkeleton } from "@/components/skeleton";
import { getCategoryNames, getStores } from "@/lib/queries";

export default function NewProductPage() {
  return (
    <>
      <Header title="Thêm sản phẩm" back="/" />
      <Suspense fallback={<FormSkeleton fields={4} image />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  const [categories, stores] = await Promise.all([getCategoryNames(), getStores()]);
  return <ProductForm categories={categories} stores={stores} />;
}
