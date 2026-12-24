"use client";

import { useEffect, useRef } from "react";

// Đánh dấu data-hydrated khi form đã gắn xong JavaScript.
// Form render sẵn data-hydrate; test chờ đến khi mọi [data-hydrate] có data-hydrated rồi mới thao tác.
export function useHydrationMarker<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.setAttribute("data-hydrated", "");
  }, []);
  return ref;
}
