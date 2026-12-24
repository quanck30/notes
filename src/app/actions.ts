"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AiError, readProductPhoto } from "@/lib/ai";
import type { AiContext, AiResult } from "@/lib/ai-rules";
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

// Cửa hàng không còn giá của sản phẩm nào thì xoá luôn, cho danh sách gợi ý khỏi rác
async function dropUnusedStores(supabase: Db) {
  const [{ data: stores }, { data: used }] = await Promise.all([
    supabase.from("stores").select("id"),
    supabase.from("prices").select("store_id"),
  ]);
  const inUse = new Set((used ?? []).map((p) => p.store_id as number));
  const unused = (stores ?? []).map((s) => s.id as number).filter((id) => !inUse.has(id));
  if (unused.length) await supabase.from("stores").delete().in("id", unused);
}

async function uploadImage(supabase: Db, image: File) {
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, image, { contentType: image.type || "image/jpeg" });
  if (error) throw new Error(`Không tải ảnh lên được: ${error.message}`);
  return path;
}

// Cửa hàng: có rồi thì dùng lại (cập nhật địa chỉ nếu sửa), chưa có thì tạo mới
async function findOrCreateStore(supabase: Db, name: string, address: string) {
  const { data: store } = await supabase.from("stores").select("id, address").eq("name", name).maybeSingle();
  if (store) {
    if (address && address !== store.address) {
      await supabase.from("stores").update({ address }).eq("id", store.id);
    }
    return store.id as number;
  }
  const { data, error } = await supabase
    .from("stores")
    .insert({ name, address: address || null })
    .select("id")
    .single();
  if (error) throw new Error(`Không lưu được cửa hàng: ${error.message}`);
  return data.id as number;
}

function saleValues(fd: FormData) {
  const onSale = fd.get("onSale") === "on";
  return {
    on_sale: onSale,
    original_price: onSale ? yenOrNull(fd, "originalPrice") : null,
    sale_until: onSale ? text(fd, "saleUntil") || null : null,
  };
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
    try {
      values.image_path = await uploadImage(supabase, image);
    } catch (e) {
      return { error: (e as Error).message };
    }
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
  await dropUnusedStores(supabase);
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

  if (!storeName) return { error: "Nhập tên cửa hàng" };
  if (price === null) return { error: "Nhập giá" };

  let storeId: number;
  try {
    storeId = await findOrCreateStore(supabase, storeName, address);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const values = {
    product_id: productId,
    store_id: storeId,
    price,
    ...saleValues(fd),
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
  if (priceId) await dropUnusedStores(supabase); // sửa sang cửa hàng khác → cửa hàng cũ có thể không còn giá nào

  revalidatePath("/", "layout");
  redirect(`/products/${productId}`);
}

export async function deletePrice(priceId: number, productId: number) {
  const supabase = db();
  await supabase.from("prices").delete().eq("id", priceId);
  await dropUnusedStores(supabase);
  revalidatePath("/", "layout");
  redirect(`/products/${productId}`);
}

// ---------- Chụp ảnh → AI điền ----------

export type AnalyzeState = { result: AiResult } | { error: string };

export async function analyzePhoto(fd: FormData): Promise<AnalyzeState> {
  const image = fd.get("image");
  if (!(image instanceof File) || image.size === 0) return { error: "Chưa có ảnh" };

  const supabase = db();
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from("products").select("id, name, categories(name)").order("name"),
    supabase.from("categories").select("name").order("name"),
  ]);
  const context: AiContext = {
    products: ((products ?? []) as unknown as { id: number; name: string; categories: { name: string } | null }[]).map(
      (p) => ({ id: p.id, name: p.name, category: p.categories?.name ?? null }),
    ),
    categories: (categories ?? []).map((c) => c.name as string),
    today: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }), // YYYY-MM-DD giờ Nhật
  };

  try {
    return { result: await readProductPhoto(image, context) };
  } catch (e) {
    console.error("analyzePhoto", e);
    return { error: e instanceof AiError ? e.message : "AI không đọc được ảnh" };
  }
}

// Lưu sản phẩm (mới, hoặc sản phẩm đã có mà AI nhận ra) cùng giá ở một cửa hàng, trong 1 lần bấm Lưu.
// Không nhập giá thì chỉ lưu sản phẩm.
export async function quickAdd(_prev: FormState, fd: FormData): Promise<FormState> {
  const supabase = db();
  const existingId = Number(text(fd, "existingProductId")) || null;
  const name = text(fd, "name");
  const storeName = text(fd, "storeName");
  const price = yenOrNull(fd, "price");
  const image = fd.get("image");
  const hasImage = image instanceof File && image.size > 0;

  if (!existingId && !name) return { error: "Nhập tên sản phẩm" };
  if (price !== null && !storeName) return { error: "Chọn cửa hàng cho giá này" };

  const now = new Date().toISOString();
  let productId: number;
  try {
    if (existingId) {
      const { data: product } = await supabase.from("products").select("id, image_path").eq("id", existingId).maybeSingle();
      if (!product) return { error: "Sản phẩm này không còn nữa, hãy tạo mới" };
      productId = product.id;
      // Sản phẩm cũ chưa có ảnh thì lấy ảnh vừa chụp
      const values: Record<string, unknown> = { updated_at: now };
      if (!product.image_path && hasImage) values.image_path = await uploadImage(supabase, image);
      await supabase.from("products").update(values).eq("id", productId);
    } else {
      const values: Record<string, unknown> = {
        name,
        category_id: await categoryId(supabase, text(fd, "category")),
        updated_at: now,
      };
      if (hasImage) values.image_path = await uploadImage(supabase, image);
      const { data, error } = await supabase.from("products").insert(values).select("id").single();
      if (error) return { error: `Không lưu được: ${error.message}` };
      productId = data.id;
    }

    if (price !== null) {
      const storeId = await findOrCreateStore(supabase, storeName, "");
      const { error } = await supabase.from("prices").upsert(
        { product_id: productId, store_id: storeId, price, ...saleValues(fd), updated_at: now },
        { onConflict: "product_id,store_id" },
      );
      if (error) return { error: `Không lưu được giá: ${error.message}` };
    }
  } catch (e) {
    return { error: (e as Error).message };
  }

  revalidatePath("/", "layout");
  redirect(`/products/${productId}`);
}
