import "server-only";
import { db } from "@/lib/supabase";
import type { Store } from "@/lib/types";

export async function getCategoryNames() {
  const { data } = await db().from("categories").select("name").order("name");
  return (data ?? []).map((c) => c.name as string);
}

export async function getStores() {
  const { data } = await db().from("stores").select("id, name, address").order("name");
  return (data ?? []) as Store[];
}
