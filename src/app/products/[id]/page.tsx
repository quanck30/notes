import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { LoadingImage } from "@/components/loading-image";
import { ProductSkeleton } from "@/components/skeleton";
import { db, imageUrl } from "@/lib/supabase";
import { dayMonth, mapsUrl, yen } from "@/lib/format";
import type { Price, Product } from "@/lib/types";

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <Suspense
      fallback={
        <>
          <Header title="" back="/" />
          <ProductSkeleton />
        </>
      }
    >
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: Pick<PageProps<"/products/[id]">, "params">) {
  const { id } = await params;
  const supabase = db();
  const { data: product } = await supabase
    .from("products")
    .select("id, name, image_path, category_id, categories(name)")
    .eq("id", id)
    .maybeSingle<Product>();
  if (!product) notFound();

  const { data } = await supabase
    .from("prices")
    .select("id, price, on_sale, original_price, sale_until, url, note, updated_at, stores(id, name, address)")
    .eq("product_id", id)
    .order("price")
    .returns<Price[]>();
  const prices = data ?? [];
  const img = imageUrl(product.image_path);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Header
        title={product.name}
        back="/"
        action={
          <Link href={`/products/${id}/edit`} className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-700 active:bg-gray-100">
            Sửa
          </Link>
        }
      />
      <main className="pb-28">
        {/* Ảnh */}
        {img ? (
          <LoadingImage src={img} alt={product.name} className="aspect-square w-full object-contain" />
        ) : (
          <div className="flex aspect-[2/1] w-full items-center justify-center bg-gray-100 text-gray-400">Chưa có ảnh</div>
        )}

        {/* Tên SP */}
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-xl font-bold">{product.name}</h2>
          {product.categories && <p className="text-sm text-gray-500">{product.categories.name}</p>}
        </div>

        {/* Bảng: Cửa hàng | Giá | Địa chỉ */}
        <div className="grid grid-cols-[1fr_auto_1fr] text-sm">
          <div className="contents font-semibold text-gray-500">
            <div className="border-b border-gray-200 bg-gray-50 px-3 py-2">Cửa hàng</div>
            <div className="border-b border-l border-gray-200 bg-gray-50 px-3 py-2 text-right">Giá</div>
            <div className="border-b border-l border-gray-200 bg-gray-50 px-3 py-2">Địa chỉ</div>
          </div>

          {prices.map((p, i) => {
            const cheapest = i === 0 && prices.length > 1;
            const bg = cheapest ? "bg-emerald-50" : "";
            const edit = `/products/${id}/prices/${p.id}/edit`;
            const saleExpired = p.sale_until && p.sale_until < today;
            return (
              <div key={p.id} className="contents" data-testid="price-row">
                <Link href={edit} className={`border-b border-gray-200 px-3 py-3 font-medium ${bg}`}>
                  {cheapest && (
                    <span className="mb-1 inline-block whitespace-nowrap rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
                      Rẻ nhất
                    </span>
                  )}
                  <span className="block">{p.stores.name}</span>
                  <span className="mt-1 block space-y-0.5 text-xs font-normal text-gray-500">
                    {p.on_sale && (
                      <span className={`block ${saleExpired ? "text-gray-400" : "text-rose-600"}`}>
                        Sale{p.sale_until && (saleExpired ? ` (hết ${dayMonth(p.sale_until)})` : ` đến ${dayMonth(p.sale_until)}`)}
                      </span>
                    )}
                    {p.note && <span className="block">{p.note}</span>}
                    <span className="block text-gray-400">cập nhật {dayMonth(p.updated_at)}</span>
                  </span>
                </Link>
                <Link href={edit} className={`border-b border-l border-gray-200 px-3 py-3 text-right ${bg}`}>
                  <span className={`block text-base font-bold ${cheapest ? "text-emerald-700" : ""}`}>{yen(p.price)}</span>
                  {p.on_sale && p.original_price && (
                    <span className="block text-xs text-gray-400 line-through">{yen(p.original_price)}</span>
                  )}
                </Link>
                <div className={`border-b border-l border-gray-200 px-3 py-3 break-words ${bg}`}>
                  {p.stores.address ? (
                    <a href={mapsUrl(p.stores.address)} target="_blank" rel="noreferrer" className="text-sky-700 underline decoration-sky-300">
                      {p.stores.address}
                    </a>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-sky-700">
                      Mở link ↗
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!prices.length && <p className="px-4 py-10 text-center text-gray-500">Chưa có giá nào. Thêm cửa hàng đầu tiên nhé.</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href={`/products/${id}/prices/new`} className="btn-primary w-full">
          + Thêm giá ở cửa hàng
        </Link>
      </div>
    </>
  );
}
