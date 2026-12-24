import { test as base, expect, type Page } from "@playwright/test";

// Chờ mọi form của app gắn xong JavaScript (xem src/components/use-hydration-marker.ts),
// tránh thao tác lúc HTML đã hiện nhưng chưa bấm/chọn được.
export async function waitHydrated(page: Page) {
  await expect(page.locator("[data-hydrate]:not([data-hydrated])")).toHaveCount(0);
}

// page.goto tự chờ hydrate sau khi mở trang
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<Page["goto"]>) => {
      const res = await goto(...args);
      await waitHydrated(page);
      return res;
    };
    await provide(page);
  },
});
export { expect };
import { createClient } from "@supabase/supabase-js";

export const BUCKET = "product-images";

export function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

// Ảnh PNG 2x2 để test upload
export const PNG = {
  name: "photo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==",
    "base64",
  ),
};

export async function resetDb() {
  const db = admin();
  // Xoá theo thứ tự khoá ngoại
  for (const table of ["prices", "products", "stores", "categories"]) {
    const { error } = await db.from(table).delete().gte("id", 0);
    if (error) throw new Error(`reset ${table}: ${error.message}`);
  }
  const { data: files } = await db.storage.from(BUCKET).list();
  if (files?.length) await db.storage.from(BUCKET).remove(files.map((f) => f.name));
}

export async function seedProduct(name: string, category?: string) {
  const db = admin();
  let category_id: number | null = null;
  if (category) {
    const { data: found } = await db.from("categories").select("id").eq("name", category).maybeSingle();
    category_id =
      found?.id ?? (await db.from("categories").insert({ name: category }).select("id").single()).data!.id;
  }
  const { data, error } = await db.from("products").insert({ name, category_id }).select("id").single();
  if (error) throw error;
  return data.id as number;
}

export async function seedStore(name: string, address: string | null = null) {
  const { data, error } = await admin().from("stores").insert({ name, address }).select("id").single();
  if (error) throw error;
  return data.id as number;
}

export async function seedPrice(productId: number, storeId: number, price: number) {
  const { error } = await admin()
    .from("prices")
    .insert({ product_id: productId, store_id: storeId, price, on_sale: false });
  if (error) throw error;
}

type PriceInput = {
  store: string;
  price: string;
  address?: string;
  sale?: { original?: string; until?: string };
  url?: string;
  note?: string;
};

// Điền form giá (dùng cho cả thêm và sửa) rồi bấm Lưu
export async function fillPriceForm(page: Page, input: PriceInput) {
  await waitHydrated(page);
  await page.getByLabel("Cửa hàng").fill(input.store);
  if (input.address !== undefined) await page.getByLabel("Địa chỉ").fill(input.address);
  await page.getByLabel("Giá (¥, đã có thuế)").fill(input.price);
  if (input.sale) {
    await page.getByLabel("Đang khuyến mãi").check();
    if (input.sale.original) await page.getByLabel("Giá gốc (¥)").fill(input.sale.original);
    if (input.sale.until) await page.getByLabel("Sale đến").fill(input.sale.until);
  }
  if (input.url) await page.getByLabel("Link").fill(input.url);
  if (input.note) await page.getByLabel("Ghi chú").fill(input.note);
  await page.getByRole("button", { name: "Lưu giá" }).click();
}

export async function addPrice(page: Page, productId: number, input: PriceInput) {
  await page.goto(`/products/${productId}/prices/new`);
  await fillPriceForm(page, input);
  await expect(page).toHaveURL(`/products/${productId}`);
}

export function priceRows(page: Page) {
  return page.getByTestId("price-row");
}

/** Hộp xác nhận xoá (SweetAlert2) */
export function confirmBox(page: Page) {
  return page.locator(".swal2-popup");
}

export async function answerConfirm(page: Page, answer: "Xoá" | "Huỷ", expectText?: string) {
  const box = confirmBox(page);
  await expect(box).toBeVisible();
  if (expectText) await expect(box).toContainText(expectText);
  await box.getByRole("button", { name: answer, exact: true }).click();
  await expect(box).toBeHidden();
}

// ---------- Gemini giả (tests/e2e/fake-gemini.mjs) ----------

export const FAKE_GEMINI = "http://localhost:3101";

export type FakeAi = {
  existingProductId?: number | null;
  name?: string;
  category?: string;
  price?: number | null;
  priceEstimated?: boolean;
  onSale?: boolean;
  originalPrice?: number | null;
  saleUntil?: string | null;
};

/** Đặt câu trả lời Gemini giả sẽ trả cho lần gọi tiếp theo. */
export async function fakeAi(result: FakeAi | { status: number }) {
  const body =
    "status" in result && typeof result.status === "number"
      ? { status: result.status }
      : {
          status: 200,
          result: {
            existingProductId: null,
            name: "",
            category: "",
            price: null,
            priceEstimated: false,
            onSale: false,
            originalPrice: null,
            saleUntil: null,
            ...result,
          },
        };
  await fetch(`${FAKE_GEMINI}/__next`, { method: "POST", body: JSON.stringify(body) });
}

/** Yêu cầu gần nhất app gửi cho Gemini giả. */
export async function lastAiRequest(): Promise<{
  model: string;
  key: string;
  prompt: string;
  hasImage: boolean;
  system: string;
}> {
  return (await fetch(`${FAKE_GEMINI}/__last`)).json();
}
