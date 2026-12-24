"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

// Ảnh có nền lấp lánh trong lúc tải, tải xong thì bỏ nền.
export function LoadingImage({ className = "", ...props }: ComponentProps<"img">) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  // Ảnh có sẵn trong cache có thể tải xong trước khi React kịp gắn onLoad
  useEffect(() => {
    if (ref.current?.complete) setLoaded(true);
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      ref={ref}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
      className={`${loaded ? "" : "shimmer"} ${className}`}
      {...props}
    />
  );
}
