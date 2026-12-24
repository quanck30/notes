"use client";

import { useId, useRef, useState } from "react";
import type { Store } from "@/lib/types";

// Ô cửa hàng: gõ tên mới, hoặc bấm ▾ để chọn từ các cửa hàng đã lưu.
export function StoreCombobox({
  id,
  stores,
  value,
  onChange,
  required,
}: {
  id: string;
  stores: Store[];
  value: string;
  onChange: (name: string) => void;
  required?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const q = value.trim().toLowerCase();
  const exact = stores.some((s) => s.name.toLowerCase() === q);
  // Đang gõ thì lọc theo chữ đã gõ; mở bằng ▾ khi ô đã có tên đúng thì hiện tất cả
  const shown = q && !exact ? stores.filter((s) => s.name.toLowerCase().includes(q)) : stores;

  function pick(name: string) {
    onChange(name);
    setOpen(false);
  }

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <input
        ref={input}
        id={id}
        name="storeName"
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="input pr-12"
        placeholder="Gõ tên hoặc bấm ▾ để chọn"
      />
      <button
        type="button"
        aria-label="Hiện danh sách gợi ý"
        onClick={() => {
          setOpen((o) => !o);
          input.current?.focus();
        }}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-gray-500 active:text-gray-800"
      >
        <span className={`transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
        >
          {shown.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-gray-500">
              {stores.length ? "Cửa hàng mới — sẽ được lưu lại" : "Chưa có cửa hàng nào được lưu"}
            </li>
          ) : (
            shown.map((s) => (
              <li
                key={s.id}
                role="option"
                aria-selected={s.name === value}
                tabIndex={-1}
                // mousedown: chọn trước khi ô mất focus
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s.name)}
                className={`cursor-pointer px-3 py-2.5 active:bg-gray-100 ${s.name === value ? "bg-emerald-50" : ""}`}
              >
                <p className="truncate">{s.name}</p>
                {s.address && <p className="truncate text-xs text-gray-500">{s.address}</p>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
