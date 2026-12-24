"use client";

import { useActionState, useRef, useState, useSyncExternalStore } from "react";
import { analyzePhoto, quickAdd, saveProduct } from "@/app/actions";
import type { FormState, Store } from "@/lib/types";
import { StoreCombobox } from "./store-combobox";
import { useHydrationMarker } from "./use-hydration-marker";
import { Wave } from "./wave";

const LAST_STORE = "so-gia:last-store"; // cửa hàng dùng lần trước, nhớ trong máy

// Thu nhỏ ảnh chụp từ điện thoại (thường 3–10MB) xuống ~1280px JPEG trước khi gửi
async function compress(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.82),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Sửa sản phẩm: chỉ ảnh, tên, danh mục.
 * Thêm sản phẩm (có `stores`): thêm nút chụp để AI điền, và phần giá ở cửa hàng (không bắt buộc).
 */
export function ProductForm({
  product,
  imageUrl,
  categories,
  stores,
}: {
  product?: { id: number; name: string; category: string };
  imageUrl?: string | null;
  categories: string[];
  stores?: Store[];
}) {
  const isNew = !!stores;
  const formRef = useHydrationMarker<HTMLFormElement>();
  const blob = useRef<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(imageUrl ?? null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [matched, setMatched] = useState<{ id: number; name: string } | null>(null);
  // null = chưa sửa → dùng cửa hàng lần trước (đọc từ máy; lúc render trên server là "")
  const lastStore = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(LAST_STORE) ?? "",
    () => "",
  );
  const [storeEdit, setStoreName] = useState<string | null>(null);
  const storeName = storeEdit ?? (isNew ? lastStore : "");
  const [price, setPrice] = useState("");
  const [priceEstimated, setPriceEstimated] = useState(false);
  const [onSale, setOnSale] = useState(false);
  const [originalPrice, setOriginalPrice] = useState("");
  const [saleUntil, setSaleUntil] = useState("");
  const [ai, setAi] = useState<"idle" | "reading" | "done" | "noPrice">("idle");
  const [aiError, setAiError] = useState<string | null>(null);

  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    if (blob.current) fd.set("image", blob.current, "photo.jpg");
    if (!isNew) return saveProduct(prev, fd);
    if (storeName.trim() && price.trim()) localStorage.setItem(LAST_STORE, storeName.trim());
    return quickAdd(prev, fd);
  }, undefined);

  async function takeImage(file: File) {
    try {
      blob.current = await compress(file);
    } catch {
      blob.current = file; // trình duyệt không đọc được (vd HEIC) → gửi nguyên file
    }
    setPreview(URL.createObjectURL(blob.current));
    setRemoved(false);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    await takeImage(file);
    setBusy(false);
  }

  async function onAiPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // chụp lại cùng ảnh vẫn chạy
    if (!file) return;
    setAi("reading");
    setAiError(null);
    await takeImage(file);

    const fd = new FormData();
    fd.set("image", blob.current!, "photo.jpg");
    const res = await analyzePhoto(fd);
    if ("error" in res) {
      setAi("idle");
      setAiError(`${res.error}. Hãy nhập tay nhé.`);
      return;
    }
    const r = res.result;
    setName(r.name);
    setCategory(r.category);
    setMatched(r.existingProductId ? { id: r.existingProductId, name: r.name } : null);
    setPrice(r.price === null ? "" : String(r.price));
    setPriceEstimated(r.priceEstimated);
    setOnSale(r.onSale);
    setOriginalPrice(r.originalPrice === null ? "" : String(r.originalPrice));
    setSaleUntil(r.saleUntil ?? "");
    setAi(r.price === null ? "noPrice" : "done");
  }

  const reading = ai === "reading";

  return (
    <form ref={formRef} data-hydrate="" action={action} className="space-y-5 p-4">
      {product && <input type="hidden" name="id" value={product.id} />}

      {isNew && (
        <div>
          <label
            className={`btn-primary w-full cursor-pointer gap-2 bg-gradient-to-r from-emerald-600 to-teal-500 py-4 text-lg ${reading ? "pointer-events-none opacity-80" : ""}`}
          >
            {reading ? (
              <>
                <Wave />
                AI đang đọc ảnh…
              </>
            ) : (
              "✨ Chụp để AI điền"
            )}
            <input
              type="file"
              accept="image/*"
              onChange={onAiPick}
              disabled={reading}
              className="sr-only"
              data-testid="ai-photo"
            />
          </label>
          {ai === "idle" && !aiError && (
            <p className="mt-1.5 text-center text-xs text-gray-500">
              Chụp sản phẩm kèm tem giá, AI sẽ điền tên, danh mục và giá.
            </p>
          )}
          {aiError && (
            <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {aiError}
            </p>
          )}
          {ai === "done" && (
            <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              AI đã điền xong, kiểm tra lại rồi bấm Lưu.
            </p>
          )}
          {ai === "noPrice" && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Ảnh không có giá, bạn nhập giá ở dưới nhé.
            </p>
          )}
        </div>
      )}

      <div>
        <span className="label">Ảnh</span>
        <label className="relative flex aspect-[4/3] w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500">
          {preview && !removed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="size-full object-contain" />
          ) : (
            <span className="inline-flex items-center gap-2">
              {busy ? (
                <>
                  <Wave />
                  Đang xử lý ảnh…
                </>
              ) : (
                "📷 Chụp hoặc chọn ảnh"
              )}
            </span>
          )}
          <input type="file" accept="image/*" onChange={onPick} className="sr-only" data-testid="photo" />
        </label>
        {preview && !removed && (
          <button
            type="button"
            onClick={() => {
              blob.current = null;
              setRemoved(true);
            }}
            className="mt-1 text-sm text-red-600"
          >
            Bỏ ảnh
          </button>
        )}
        {removed && imageUrl && <input type="hidden" name="removeImage" value="on" />}
      </div>

      {matched ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <input type="hidden" name="existingProductId" value={matched.id} />
          <p className="text-sm text-emerald-900">
            Đã có sản phẩm <b>{matched.name}</b>, giá sẽ được thêm vào sản phẩm này.
          </p>
          <button type="button" onClick={() => setMatched(null)} className="mt-1 text-sm font-medium text-emerald-700 underline">
            Không phải, tạo sản phẩm mới
          </button>
        </div>
      ) : (
        <>
          <div>
            <label className="label" htmlFor="name">Tên sản phẩm</label>
            <input
              id="name"
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              placeholder="vd: Sữa tươi"
            />
          </div>

          <div>
            <label className="label" htmlFor="category">Danh mục</label>
            <input
              id="category"
              name="category"
              list="category-list"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input"
              placeholder="vd: Đồ uống"
              autoComplete="off"
            />
            <datalist id="category-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </>
      )}

      {isNew && (
        <fieldset className="space-y-4 rounded-xl border border-gray-200 p-3">
          <legend className="px-1 text-sm font-semibold text-gray-700">Giá ở cửa hàng</legend>
          <p className="-mt-2 text-xs text-gray-500">Không bắt buộc. Để trống giá nếu chỉ muốn lưu sản phẩm.</p>

          <div>
            <label className="label" htmlFor="storeName">Cửa hàng</label>
            <StoreCombobox id="storeName" stores={stores} value={storeName} onChange={setStoreName} />
          </div>

          <div>
            <label className="label" htmlFor="price">Giá (¥, đã có thuế)</label>
            <input
              id="price"
              name="price"
              inputMode="numeric"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setPriceEstimated(false);
              }}
              className="input text-xl font-semibold"
              placeholder="vd: 258"
            />
            {priceEstimated && (
              <p className="mt-1 text-xs text-amber-700">AI tính từ giá chưa thuế, kiểm tra lại nhé.</p>
            )}
          </div>

          <label className="flex items-center gap-3 font-medium">
            <input
              type="checkbox"
              name="onSale"
              checked={onSale}
              onChange={(e) => setOnSale(e.target.checked)}
              className="size-5 accent-rose-600"
            />
            Đang khuyến mãi
          </label>
          {onSale && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="originalPrice">Giá gốc (¥)</label>
                <input
                  id="originalPrice"
                  name="originalPrice"
                  inputMode="numeric"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="label" htmlFor="saleUntil">Sale đến</label>
                <input
                  id="saleUntil"
                  name="saleUntil"
                  type="date"
                  value={saleUntil}
                  onChange={(e) => setSaleUntil(e.target.value)}
                  className="input"
                />
              </div>
            </div>
          )}
        </fieldset>
      )}

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button disabled={pending || busy || reading} className="btn-primary w-full">
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Wave />
            Đang lưu…
          </span>
        ) : (
          "Lưu"
        )}
      </button>
    </form>
  );
}
