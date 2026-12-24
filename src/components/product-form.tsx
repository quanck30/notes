"use client";

import { useActionState, useRef, useState } from "react";
import { saveProduct } from "@/app/actions";
import { useHydrationMarker } from "./use-hydration-marker";
import { Wave } from "@/components/wave";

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

export function ProductForm({
  product,
  imageUrl,
  categories,
}: {
  product?: { id: number; name: string; category: string };
  imageUrl?: string | null;
  categories: string[];
}) {
  const formRef = useHydrationMarker<HTMLFormElement>();
  const blob = useRef<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(imageUrl ?? null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);

  const [state, action, pending] = useActionState(async (prev: Parameters<typeof saveProduct>[0], fd: FormData) => {
    if (blob.current) fd.set("image", blob.current, "photo.jpg");
    return saveProduct(prev, fd);
  }, undefined);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      blob.current = await compress(file);
    } catch {
      blob.current = file; // trình duyệt không đọc được (vd HEIC) → gửi nguyên file
    }
    setPreview(URL.createObjectURL(blob.current));
    setRemoved(false);
    setBusy(false);
  }

  return (
    <form ref={formRef} data-hydrate="" action={action} className="space-y-5 p-4">
      {product && <input type="hidden" name="id" value={product.id} />}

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
          <input type="file" accept="image/*" onChange={onPick} className="sr-only" />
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

      <div>
        <label className="label" htmlFor="name">Tên sản phẩm</label>
        <input id="name" name="name" required defaultValue={product?.name} className="input" placeholder="vd: 明治おいしい牛乳 1L" />
      </div>

      <div>
        <label className="label" htmlFor="category">Danh mục</label>
        <input id="category" name="category" list="category-list" defaultValue={product?.category} className="input" placeholder="vd: Đồ uống" autoComplete="off" />
        <datalist id="category-list">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button disabled={pending || busy} className="btn-primary w-full">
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
