"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { deleteProduct } from "@/app/actions";
import { confirmDelete } from "./confirm-delete";
import { useHydrationMarker } from "./use-hydration-marker";
import { Wave } from "./wave";

const HOLD_MS = 500; // nhấn giữ bao lâu thì mở menu
const MOVE_PX = 10; // ngón tay trượt quá ngần này là đang cuộn, không tính là giữ

// Nhấn giữ (hoặc chuột phải) vào một sản phẩm ở trang chủ → hiện menu tuỳ chọn.
export function ProductMenu({ id, name, children }: { id: number; name: string; children: ReactNode }) {
  const ref = useHydrationMarker<HTMLDivElement>();
  const [open, setOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false); // vừa mở menu bằng nhấn giữ → chặn cú bấm mở trang ngay sau đó

  const cancel = () => {
    clearTimeout(timer.current);
    start.current = null;
  };
  const show = () => {
    held.current = true;
    navigator.vibrate?.(10);
    setOpen(true);
  };

  const remove = async () => {
    if (!(await confirmDelete("Xoá sản phẩm?", `Xoá “${name}” và toàn bộ giá của nó?`))) return;
    startDelete(async () => {
      await deleteProduct(id);
      setOpen(false);
    });
  };

  return (
    <>
      <div
        ref={ref}
        data-hydrate=""
        className="touch-manipulation select-none [-webkit-touch-callout:none]"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          held.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          timer.current = setTimeout(show, HOLD_MS);
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) cancel();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => {
          e.preventDefault();
          cancel();
          show();
        }}
        onClickCapture={(e) => {
          if (held.current) {
            e.preventDefault();
            e.stopPropagation();
            held.current = false;
          }
        }}
      >
        {children}
      </div>

      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-label={name} data-testid="product-menu">
          <button
            aria-label="Đóng"
            className="absolute inset-0 bg-black/40"
            onClick={() => !deleting && setOpen(false)}
          />
          <div className="relative w-full max-w-md space-y-2 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <div className="overflow-hidden rounded-2xl bg-white">
              <p className="truncate border-b border-gray-100 px-4 py-3 text-center text-sm text-gray-500">{name}</p>
              <Link href={`/products/${id}/edit`} className="block px-4 py-3.5 text-center active:bg-gray-50">
                Sửa sản phẩm
              </Link>
              <Link
                href={`/products/${id}/prices/new`}
                className="block border-t border-gray-100 px-4 py-3.5 text-center active:bg-gray-50"
              >
                Thêm giá
              </Link>
              <button
                onClick={remove}
                disabled={deleting}
                className="flex w-full items-center justify-center gap-2 border-t border-gray-100 px-4 py-3.5 font-medium text-red-600 active:bg-red-50 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Wave />
                    Đang xoá…
                  </>
                ) : (
                  "Xoá sản phẩm"
                )}
              </button>
            </div>
            <button
              onClick={() => setOpen(false)}
              disabled={deleting}
              className="w-full rounded-2xl bg-white px-4 py-3.5 font-semibold active:bg-gray-50"
            >
              Huỷ
            </button>
          </div>
        </div>
      )}
    </>
  );
}
