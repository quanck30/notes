"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { text, yenOrNull } from "@/lib/form";
import { db, IMAGE_BUCKET } from "@/lib/supabase";
import type { FormState } from "@/lib/types";

type Db = ReturnType<typeof db>;

async function categoryId(supabase: Db, name: string) {
  if (!name) return null;
  const { data: found } = await supabase.from("categories").select("id").eq("name", name).maybeSingle();
  if (found) return found.id as number;
  const { data, error } = await supabase.from("categories").insert({ name }).select("id").single();
  if (error) throw error;
  return data.id as number;
}

// Danh mục không còn sản phẩm nào thì xoá luôn
async function dropIfUnused(supabase: Db, categoryId: number | null) {
  if (!categoryId) return;
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", categoryId);
  if (count === 0) await supabase.from("categories").delete().eq("id", categoryId);
}

// ---------- Sản phẩm ----------

export async function saveProduct(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = db();
  const id = text(fd, "id");
  const name = text(fd, "name");
  if (!name) return { error: "Nhập tên sản phẩm" };

  let oldImage: string | null = null;
  let oldCategory: number | null = null;
  if (id) {
    const { data } = await supabase
      .from("products")
      .select("image_path, category_id")
      .eq("id", id)
      .single();
    oldImage = data?.image_path ?? null;
    oldCategory = data?.category_id ?? null;
  }

  const values: Record<string, unknown> = {
    name,
    category_id: await categoryId(supabase, text(fd, "category")),
    updated_at: new Date().toISOString(),
  };

  const image = fd.get("image");
  if (image instanceof File && image.size > 0) {
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
      .from(IMAGE_BUCKET)
      .upload(path, image, { contentType: image.type || "image/jpeg" });
    if (error) return { error: `Không tải ảnh lên được: ${error.message}` };
    values.image_path = path;
  } else if (fd.get("removeImage") === "on") {
    values.image_path = null;
  }

  const query = id
    ? supabase.from("products").update(values).eq("id", id).select("id").single()
    : supabase.from("products").insert(values).select("id").single();
  const { data, error } = await query;
  if (error) return { error: `Không lưu được: ${error.message}` };

  if (oldImage && "image_path" in values) {
    await supabase.storage.from(IMAGE_BUCKET).remove([oldImage]);
  }
  if (oldCategory !== values.category_id) await dropIfUnused(supabase, oldCategory);

  revalidatePath("/", "layout");
  redirect(`/products/${data.id}`);
}

export async function deleteProduct(id: number) {
  const supabase = db();
  const { data } = await supabase
    .from("products")
    .select("image_path, category_id")
    .eq("id", id)
    .single();
  await supabase.from("products").delete().eq("id", id);
  if (data?.image_path) await supabase.storage.from(IMAGE_BUCKET).remove([data.image_path]);
  await dropIfUnused(supabase, data?.category_id ?? null);
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------- Giá theo cửa hàng ----------

export async function savePrice(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = db();
  const productId = Number(text(fd, "productId"));
  const priceId = text(fd, "priceId");
  const storeName = text(fd, "storeName");
  const address = text(fd, "address");
  const price = yenOrNull(fd, "price");
  const onSale = fd.get("onSale") === "on";

  if (!storeName) return { error: "Nhập tên cửa hàng" };
  if (price === null) return { error: "Nhập giá" };

  // Cửa hàng: có rồi thì dùng lại (cập nhật địa chỉ nếu sửa), chưa có thì tạo mới
  let storeId: number;
  const { data: store } = await supabase
    .from("stores")
    .select("id, address")
    .eq("name", storeName)
    .maybeSingle();
  if (store) {
    storeId = store.id;
    if (address && address !== store.address) {
      await supabase.from("stores").update({ address }).eq("id", storeId);
    }
  } else {
    const { data, error } = await supabase
      .from("stores")
      .insert({ name: storeName, address: address || null })
      .select("id")
      .single();
    if (error) return { error: `Không lưu được cửa hàng: ${error.message}` };
    storeId = data.id;
  }

  const values = {
    product_id: productId,
    store_id: storeId,
    price,
    on_sale: onSale,
    original_price: onSale ? yenOrNull(fd, "originalPrice") : null,
    sale_until: onSale ? text(fd, "saleUntil") || null : null,
    url: text(fd, "url") || null,
    note: text(fd, "note") || null,
    updated_at: new Date().toISOString(),
  };

  const { error } = priceId
    ? await supabase.from("prices").update(values).eq("id", priceId)
    : // Cửa hàng này đã có giá cho sản phẩm → ghi đè
      await supabase.from("prices").upsert(values, { onConflict: "product_id,store_id" });

  if (error?.code === "23505") {
    return { error: `Sản phẩm này đã có giá ở “${storeName}” rồi. Hãy sửa dòng đó.` };
  }
  if (error) return { error: `Không lưu được giá: ${error.message}` };

  await supabase.from("products").update({ updated_at: values.updated_at }).eq("id", productId);

  revalidatePath("/", "layout");
  redirect(`/products/${productId}`);
}

export async function deletePrice(priceId: number, productId: number) {
  await db().from("prices").delete().eq("id", priceId);
  revalidatePath("/", "layout");
  redirect(`/products/${productId}`);
}
