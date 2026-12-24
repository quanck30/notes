# So giá

App so sánh giá một sản phẩm giữa các cửa hàng (dùng riêng, chặn bằng mật khẩu chung). Next.js 16 + Supabase, deploy trên Vercel.

## Cài đặt

1. Tạo project trên [Supabase](https://supabase.com), mở **SQL Editor** và chạy [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql).
2. Điền `.env.local` (xem [.env.example](.env.example)):
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: secret key (chỉ dùng ở server)
   - `APP_PASSWORD`: mật khẩu chung
   - `GEMINI_API_KEY`: key Gemini từ [Google AI Studio](https://aistudio.google.com/apikey), cho nút "✨ Chụp để AI điền" (chỉ dùng ở server)
3. `npm install` rồi `npm run dev`, mở http://localhost:3000

## Deploy lên Vercel

Import repo trên Vercel, thêm 4 biến môi trường ở trên trong Settings → Environment Variables, rồi deploy.

## Cấu trúc

- `src/app/page.tsx`: danh sách sản phẩm (tìm kiếm, lọc theo danh mục, giá rẻ nhất)
- `src/app/products/[id]/page.tsx`: chi tiết sản phẩm, bảng Cửa hàng | Giá | Địa chỉ
- `src/app/actions.ts`: server actions lưu/xoá sản phẩm, giá, cửa hàng
- `src/proxy.ts`: chặn mật khẩu chung
