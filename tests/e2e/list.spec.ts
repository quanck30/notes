import { expect, test } from "@playwright/test";
import { resetDb, seedPrice, seedProduct, seedStore } from "./helpers";

test.beforeAll(async () => {
  await resetDb();
  const milk = await seedProduct("明治おいしい牛乳 1L", "Đồ uống");
  await seedProduct("お茶 500ml", "Đồ uống");
  await seedProduct("Nước giặt 50%_off", "Gia dụng");
  const a = await seedStore("イオン", "東京都板橋区");
  const b = await seedStore("業務スーパー", "東京都新宿区");
  await seedPrice(milk, a, 258);
  await seedPrice(milk, b, 228);
});

function items(page: import("@playwright/test").Page) {
  return page.locator("main ul > li");
}

test.describe("Danh sách sản phẩm", () => {
  test("hiện giá rẻ nhất, tên cửa hàng và số cửa hàng", async ({ page }) => {
    await page.goto("/");
    const milk = page.getByRole("link", { name: /明治おいしい牛乳/ });
    await expect(milk).toContainText("¥228");
    await expect(milk).toContainText("業務スーパー");
    await expect(milk).toContainText("2 cửa hàng");
    await expect(page.getByRole("link", { name: /お茶/ })).toContainText("Chưa có giá");
  });

  test("tìm theo một phần tên tiếng Nhật", async ({ page }) => {
    await page.goto("/");
    await page.getByPlaceholder("Tìm sản phẩm…").fill("牛乳");
    await page.getByPlaceholder("Tìm sản phẩm…").press("Enter");
    await expect(page).toHaveURL("/?q=%E7%89%9B%E4%B9%B3");
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText("明治おいしい牛乳");
  });

  test("tìm không phân biệt hoa thường", async ({ page }) => {
    await page.goto("/?q=OFF");
    await expect(items(page)).toHaveCount(1);
  });

  test("ký tự % và _ được tìm đúng chữ", async ({ page }) => {
    await page.goto(`/?q=${encodeURIComponent("50%_")}`);
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText("Nước giặt");
    await page.goto(`/?q=${encodeURIComponent("%")}`);
    await expect(items(page)).toHaveCount(1);
  });

  test("không có kết quả thì báo", async ({ page }) => {
    await page.goto("/?q=khongco");
    await expect(page.getByText("Không tìm thấy sản phẩm nào.")).toBeVisible();
  });

  test("lọc theo danh mục và quay về Tất cả", async ({ page }) => {
    await page.goto("/");
    await expect(items(page)).toHaveCount(3);

    await page.getByRole("link", { name: "Gia dụng", exact: true }).click();
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText("Nước giặt");

    await page.getByRole("link", { name: "Đồ uống", exact: true }).click();
    await expect(items(page)).toHaveCount(2);

    await page.getByRole("link", { name: "Tất cả", exact: true }).click();
    await expect(page).toHaveURL("/");
    await expect(items(page)).toHaveCount(3);
  });

  test("tìm kiếm trong một danh mục", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Đồ uống", exact: true }).click();
    await page.getByPlaceholder("Tìm sản phẩm…").fill("お茶");
    await page.getByPlaceholder("Tìm sản phẩm…").press("Enter");
    await expect(page).toHaveURL(/cat=\d+/);
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText("お茶");
  });
});
