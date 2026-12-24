import { resetDb } from "./helpers";

export default async function globalSetup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.APP_PASSWORD) {
    throw new Error("Thiếu NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / APP_PASSWORD trong môi trường.");
  }
  // Test xoá sạch database → chỉ cho chạy với Supabase local, không bao giờ với project thật
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(`Từ chối chạy test: database ${host} không phải Supabase local.`);
  }
  await resetDb();
}
