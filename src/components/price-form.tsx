"use client";

import { useActionState, useState } from "react";
import { savePrice } from "@/app/actions";
import type { Price, Store } from "@/lib/types";
import { useHydrationMarker } from "./use-hydration-marker";
import { Wave } from "@/components/wave";

export function PriceForm({
  productId,
  price,
  stores,
}: {
  productId: number;
  price?: Price;
  stores: Store[];
}) {
  const formRef = useHydrationMarker<HTMLFormElement>();
  const [state, action, pending] = useActionState(savePrice, undefined);
  const [address, setAddress] = useState(price?.stores.address ?? "");
  const [known, setKnown] = useState(!!price);
  const [onSale, setOnSale] = useState(price?.on_sale ?? false);

  function onStoreChange(name: string) {
    const store = stores.find((s) => s.name === name.trim());
    setKnown(!!store);
    if (store) setAddress(store.address ?? "");
  }

  return (
    <form ref={formRef} data-hydrate="" action={action} className="space-y-5 p-4">
      <input type="hidden" name="productId" value={productId} />
      {price && <input type="hidden" name="priceId" value={price.id} />}

      <div>
        <label className="label" htmlFor="storeName">Cửa hàng</label>
        <input
          id="storeName"
          name="storeName"
          list="store-list"
          required
          autoComplete="off"
          defaultValue={price?.stores.name}
          onChange={(e) => onStoreChange(e.target.value)}
          className="input"
          placeholder="Gõ tên hoặc chọn cửa hàng đã lưu"
        />
        <datalist id="store-list">
          {stores.map((s) => (
            <option key={s.id} value={s.name}>
              {s.address ?? ""}
            </option>
          ))}
        </datalist>
      </div>

      <div>
        <label className="label" htmlFor="address">Địa chỉ</label>
        <input id="address" name="address" value={address} onChange={(e) => setAddress(e.target.value)} className="input" placeholder="vd: 新宿区西新宿1-1-1" />
        {known && <p className="mt-1 text-xs text-gray-500">Cửa hàng đã lưu — sửa địa chỉ ở đây sẽ cập nhật cho mọi sản phẩm.</p>}
      </div>

      <div>
        <label className="label" htmlFor="price">Giá (¥, đã có thuế)</label>
        <input id="price" name="price" inputMode="numeric" required defaultValue={price?.price} className="input text-xl font-semibold" placeholder="vd: 258" />
      </div>

      <div className="rounded-xl border border-gray-200 p-3">
        <label className="flex items-center gap-3 font-medium">
          <input type="checkbox" name="onSale" checked={onSale} onChange={(e) => setOnSale(e.target.checked)} className="size-5 accent-rose-600" />
          Đang khuyến mãi
        </label>
        {onSale && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="originalPrice">Giá gốc (¥)</label>
              <input id="originalPrice" name="originalPrice" inputMode="numeric" defaultValue={price?.original_price ?? ""} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="saleUntil">Sale đến</label>
              <input id="saleUntil" name="saleUntil" type="date" defaultValue={price?.sale_until ?? ""} className="input" />
            </div>
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="url">Link</label>
        <input id="url" name="url" type="url" defaultValue={price?.url ?? ""} className="input" placeholder="https://…" />
      </div>

      <div>
        <label className="label" htmlFor="note">Ghi chú</label>
        <textarea id="note" name="note" rows={2} defaultValue={price?.note ?? ""} className="input" />
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button disabled={pending} className="btn-primary w-full">
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Wave />
            Đang lưu…
          </span>
        ) : (
          "Lưu giá"
        )}
      </button>
    </form>
  );
}
