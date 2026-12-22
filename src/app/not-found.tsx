import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-gray-500">Không tìm thấy trang này.</p>
      <Link href="/" className="btn-secondary">Về trang chủ</Link>
    </main>
  );
}
