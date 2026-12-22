import "server-only";
import { createClient } from "@supabase/supabase-js";

export const IMAGE_BUCKET = "product-images";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Chỉ dùng ở server. App không có đăng nhập, quyền truy cập được chặn bằng mật khẩu chung (src/proxy.ts).
export function db() {
  return createClient(url, key, { auth: { persistSession: false } });
}

export function imageUrl(path: string | null) {
  if (!path) return null;
  return `${url}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;
}
