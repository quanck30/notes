import { Suspense } from "react";
import { Header } from "@/components/header";
import { ProductForm } from "@/components/product-form";
import { FormSkeleton } from "@/components/skeleton";
import { getCategoryNames } from "@/lib/queries";

export default function NewProductPage() {
  return (
    <>
      <Header title="Thêm sản phẩm" back="/" />
      <Suspense fallback={<FormSkeleton fields={2} image />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  return <ProductForm categories={await getCategoryNames()} />;
}
