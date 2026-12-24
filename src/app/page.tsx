import Link from "next/link";
import { Suspense } from "react";
import { LoadingImage } from "@/components/loading-image";
import { ProductMenu } from "@/components/product-menu";
import { Header } from "@/components/header";
import { ListSkeleton } from "@/components/skeleton";
import { db, imageUrl } from "@/lib/supabase";
import { yen } from "@/lib/format";
import { likePattern } from "@/lib/form";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Header title="So giá" />
      <Suspense fallback={<ListSkeleton />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
      <Link
        href="/products/new"
        aria-label="Thêm sản phẩm"
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 z-20 ml-[min(calc(50vw-4.5rem),9.5rem)] flex size-14 items-center justify-center rounded-full bg-emerald-600 text-3xl text-white shadow-lg active:bg-emerald-700"
      >
        +
      </Link>
    </>
  );
}

type Row = {
  id: number;
  name: string;
  image_path: string | null;
  categories: { name: string } | null;
  prices: { price: number; stores: { name: string } }[];
};

async function ProductList({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const cat = typeof params.cat === "string" ? params.cat : "";

  const supabase = db();
  let query = supabase
    .from("products")
    .select("id, name, image_path, categories(name), prices(price, stores(name))")
    .order("updated_at", { ascending: false });
  if (q) query = query.ilike("name", likePattern(q));
  if (cat) query = query.eq("category_id", cat);

  const [{ data: products, error }, { data: categories }] = await Promise.all([
    query.returns<Row[]>(),
    supabase.from("categories").select("id, name").order("name"),
  ]);
  if (error) throw new Error(error.message);

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-sm ${
      active ? "border-emerald-600 bg-emerald-600 text-white" : "border-gray-300 bg-white text-gray-700"
    }`;
  const href = (c: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (c) sp.set("cat", c);
    const s = sp.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <main className="pb-24">
      <form className="p-4 pb-2">
        {cat && <input type="hidden" name="cat" value={cat} />}
        <input name="q" type="search" defaultValue={q} placeholder="Tìm sản phẩm…" className="input" />
      </form>

      {!!categories?.length && (
        <nav className="flex gap-2 overflow-x-auto px-4 pb-2">
          <Link href={href("")} className={chip(!cat)}>
            Tất cả
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={href(String(c.id))} className={chip(cat === String(c.id))}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {!products?.length ? (
        <p className="px-4 py-16 text-center text-gray-500">
          {q || cat ? "Không tìm thấy sản phẩm nào." : "Chưa có sản phẩm. Bấm + để thêm."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {products.map((p) => {
            const cheapest = p.prices.reduce<Row["prices"][number] | null>(
              (min, x) => (!min || x.price < min.price ? x : min),
              null,
            );
            const img = imageUrl(p.image_path);
            return (
              <li key={p.id}>
                <ProductMenu id={p.id} name={p.name}>
                  <Link href={`/products/${p.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-gray-50">
                    {img ? (
                      <LoadingImage src={img} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-2xl text-gray-300">
                        ?
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      {p.categories && <p className="text-xs text-gray-500">{p.categories.name}</p>}
                      {cheapest ? (
                        <p className="mt-0.5 truncate text-sm">
                          <span className="font-semibold text-emerald-700">{yen(cheapest.price)}</span>
                          <span className="text-gray-500"> · {cheapest.stores.name}</span>
                          {p.prices.length > 1 && (
                            <span className="text-gray-400"> · {p.prices.length} cửa hàng</span>
                          )}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sm text-gray-400">Chưa có giá</p>
                      )}
                    </div>
                  </Link>
                </ProductMenu>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
