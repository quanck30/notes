import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Noto_Sans_JP } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { PullToRefresh } from "@/components/pull-to-refresh";
import "./globals.css";

// Chữ Việt/Latin: Be Vietnam Pro. Chữ Nhật: Noto Sans JP (trình duyệt chỉ tải phần chữ cần dùng).
const vietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-vietnam",
});

const japanese = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-japanese",
  preload: false,
});

export const metadata: Metadata = {
  title: "So giá",
  description: "So sánh giá sản phẩm giữa các cửa hàng",
  applicationName: "So giá",
  // Khi "Thêm vào MH chính" trên iPhone: mở toàn màn hình, tên dưới icon là "So giá"
  appleWebApp: { capable: true, title: "So giá", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // để dùng env(safe-area-inset-*) cho thanh home của iPhone
  themeColor: "#059669",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${vietnam.variable} ${japanese.variable} h-full antialiased`}>
      <body className="min-h-full">
        <NextTopLoader color="#059669" height={3} showSpinner={false} shadow={false} />
        <PullToRefresh />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-white shadow-sm">{children}</div>
      </body>
    </html>
  );
}
