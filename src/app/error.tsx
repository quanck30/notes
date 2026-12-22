"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-medium">Có lỗi xảy ra</p>
      <p className="text-sm text-gray-500">{error.message}</p>
      <button onClick={reset} className="btn-secondary">Thử lại</button>
    </main>
  );
}
