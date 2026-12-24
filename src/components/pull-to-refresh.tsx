"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Wave } from "./wave";

const THRESHOLD = 70; // kéo quá ngần này (px) rồi thả thì tải lại
const MAX = 110;

// App mở từ màn hình chính (PWA) không có "kéo xuống để tải lại" của trình duyệt,
// nên tự làm. Mở trong trình duyệt thường thì để trình duyệt lo.
function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function PullToRefresh() {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const pullRef = useRef(0);

  useEffect(() => {
    if (!isStandalone()) return;
    let startY: number | null = null;

    const set = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };
    const onStart = (e: TouchEvent) => {
      startY = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      if (window.scrollY > 0) return set(0);
      const dy = e.touches[0].clientY - startY;
      set(dy > 0 ? Math.min(dy * 0.5, MAX) : 0);
    };
    const onEnd = () => {
      if (startY !== null && pullRef.current >= THRESHOLD) {
        startRefresh(() => router.refresh());
      }
      startY = null;
      set(0);
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    document.documentElement.dataset.pullToRefresh = "on"; // cho test biết đã sẵn sàng
    return () => {
      delete document.documentElement.dataset.pullToRefresh;
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const offset = refreshing ? THRESHOLD : pull;
  if (offset === 0) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
      style={{ top: `calc(env(safe-area-inset-top) + ${offset - 40}px)` }}
    >
      <div
        className="flex size-10 items-center justify-center rounded-full bg-white text-xl text-emerald-600 shadow-md"
        style={{ opacity: refreshing ? 1 : Math.min(pull / THRESHOLD, 1) }}
      >
        {refreshing ? (
          <Wave className="text-base" />
        ) : (
          <span style={{ transform: `rotate(${pull * 3}deg)` }}>↻</span>
        )}
      </div>
    </div>
  );
}
