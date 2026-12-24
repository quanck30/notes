import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/supabase";
import type { Store } from "@/lib/types";

// connection(): luôn đọc database lúc có request, không chạy lúc build (build không cần biến môi trường Supabase)

export async function getCategoryNames() {
  await connection();
  const { data } = await db().from("categories").select("name").order("name");
  return (data ?? []).map((c) => c.name as string);
}

export async function getStores() {
  await connection();
  const { data } = await db().from("stores").select("id, name, address").order("name");
  return (data ?? []) as Store[];
}
