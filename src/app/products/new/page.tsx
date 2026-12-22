import { Suspense } from "react";
import { Header } from "@/components/header";
import { ProductForm } from "@/components/product-form";
import { Skeleton } from "@/components/skeleton";
import { getCategoryNames } from "@/lib/queries";

export default function NewProductPage() {
  return (
    <>
      <Header title="Thêm sản phẩm" back="/" />
      <Suspense fallback={<Skeleton />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  return <ProductForm categories={await getCategoryNames()} />;
}
