import { expect, test, admin, BUCKET, PNG, resetDb } from "./helpers";

test.describe.configure({ mode: "serial" });
test.beforeAll(resetDb);

let productUrl = "";

test.describe("Sản phẩm", () => {
  test("trang chủ trống thì hướng dẫn bấm +", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Chưa có sản phẩm. Bấm + để thêm.")).toBeVisible();
  });

  test("thêm sản phẩm có ảnh và danh mục", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Thêm sản phẩm" }).click();
    await expect(page).toHaveURL("/products/new");

    await page.locator('input[type="file"]').setInputFiles(PNG);
    await expect(page.locator("form img")).toBeVisible(); // xem trước ảnh
    await page.getByLabel("Tên sản phẩm").fill("明治おいしい牛乳 1L");
    await page.getByLabel("Danh mục").fill("Đồ uống");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page).toHaveURL(/\/products\/\d+$/);
    productUrl = new URL(page.url()).pathname;
    await expect(page.getByRole("heading", { name: "明治おいしい牛乳 1L", level: 2 })).toBeVisible();
    await expect(page.getByText("Đồ uống")).toBeVisible();
    await expect(page.getByText("Chưa có giá nào")).toBeVisible();

    // Ảnh đã lên Supabase Storage (đã nén thành JPEG) và hiển thị được
    const img = page.getByRole("img", { name: "明治おいしい牛乳 1L" });
    await expect(img).toHaveAttribute("src", /\/storage\/v1\/object\/public\/product-images\/.+\.jpg$/);
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  });

  test("sản phẩm mới hiện ở trang chủ, chưa có giá", async ({ page }) => {
    await page.goto("/");
    const item = page.getByRole("link", { name: /明治おいしい牛乳 1L/ });
    await expect(item).toContainText("Đồ uống");
    await expect(item).toContainText("Chưa có giá");
    await item.click();
    await expect(page).toHaveURL(productUrl);
  });

  test("form thêm sản phẩm gợi ý danh mục đã có", async ({ page }) => {
    await page.goto("/products/new");
    await expect(page.locator('#category-list option[value="Đồ uống"]')).toHaveCount(1);
  });

  test("sửa tên và danh mục", async ({ page }) => {
    await page.goto(productUrl);
    await page.getByRole("link", { name: "Sửa", exact: true }).click();
    await expect(page.getByLabel("Tên sản phẩm")).toHaveValue("明治おいしい牛乳 1L");
    await expect(page.getByLabel("Danh mục")).toHaveValue("Đồ uống");

    await page.getByLabel("Tên sản phẩm").fill("森永牛乳 1L");
    await page.getByLabel("Danh mục").fill("Sữa");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page).toHaveURL(productUrl);
    await expect(page.getByRole("heading", { name: "森永牛乳 1L", level: 2 })).toBeVisible();
    await expect(page.getByText("Sữa", { exact: true })).toBeVisible();

    // "Đồ uống" không còn sản phẩm nào → bị xoá, "Sữa" còn
    const { data } = await admin().from("categories").select("name");
    expect(data?.map((c) => c.name)).toEqual(["Sữa"]);
  });

  test("bỏ ảnh thì ảnh bị xoá khỏi Storage", async ({ page }) => {
    await page.goto(`${productUrl}/edit`);
    await page.getByRole("button", { name: "Bỏ ảnh" }).click();
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page).toHaveURL(productUrl);
    await expect(page.getByText("Chưa có ảnh")).toBeVisible();

    const { data } = await admin().storage.from(BUCKET).list();
    expect(data ?? []).toHaveLength(0);

    const { data: categories } = await admin().from("categories").select("id");
    expect(categories).toHaveLength(0);
  });

  test("thay ảnh mới thì ảnh cũ bị xoá khỏi Storage", async ({ page }) => {
    for (let i = 0; i < 2; i++) {
      await page.goto(`${productUrl}/edit`);
      await page.locator('input[type="file"]').setInputFiles(PNG);
      await expect(page.locator("form img")).toBeVisible();
      await page.getByRole("button", { name: "Lưu" }).click();
      await expect(page).toHaveURL(productUrl);
    }
    const { data } = await admin().storage.from(BUCKET).list();
    expect(data ?? []).toHaveLength(1);
  });

  test("bấm Huỷ ở hộp xác nhận thì không xoá", async ({ page }) => {
    await page.goto(`${productUrl}/edit`);
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("button", { name: "Xoá sản phẩm" }).click();
    await page.goto(productUrl);
    await expect(page.getByRole("heading", { name: "森永牛乳 1L", level: 2 })).toBeVisible();
  });

  test("xoá sản phẩm thì xoá luôn ảnh và giá", async ({ page }) => {
    await page.goto(`${productUrl}/edit`);
    page.once("dialog", (d) => {
      expect(d.message()).toContain("森永牛乳 1L");
      return d.accept();
    });
    await page.getByRole("button", { name: "Xoá sản phẩm" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Chưa có sản phẩm. Bấm + để thêm.")).toBeVisible();

    const { data } = await admin().storage.from(BUCKET).list();
    expect(data ?? []).toHaveLength(0);

    const { data: categories } = await admin().from("categories").select("id");
    expect(categories).toHaveLength(0);
  });

  test("sản phẩm không tồn tại thì báo không tìm thấy", async ({ page }) => {
    await page.goto("/products/999999");
    await expect(page.getByText("Không tìm thấy trang này.")).toBeVisible();
  });
});
