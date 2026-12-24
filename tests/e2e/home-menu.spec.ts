import type { Page } from "@playwright/test";
import { admin, expect, resetDb, seedPrice, seedProduct, seedStore, test, answerConfirm } from "./helpers";

test.describe.configure({ mode: "serial" });

let milk = 0;
test.beforeAll(async () => {
  await resetDb();
  milk = await seedProduct("明治おいしい牛乳 1L", "Đồ uống");
  await seedProduct("お茶 500ml");
  await seedPrice(milk, await seedStore("イオン"), 258);
});

function item(page: Page, name: string) {
  return page.locator("main ul > li").filter({ hasText: name });
}

// Nhấn giữ bằng chuột (Playwright chưa có thao tác giữ trên màn hình cảm ứng)
async function hold(page: Page, name: string, ms = 800) {
  const box = (await item(page, name).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

const menu = (page: Page) => page.getByTestId("product-menu");

test.describe("Nhấn giữ sản phẩm ở trang chủ", () => {
  test("nhấn giữ thì hiện menu, không mở trang sản phẩm", async ({ page }) => {
    await page.goto("/");
    await hold(page, "明治おいしい牛乳 1L");
    await expect(menu(page)).toBeVisible();
    await expect(menu(page).getByText("明治おいしい牛乳 1L")).toBeVisible();
    await expect(page).toHaveURL("/");
  });

  test("bấm nhanh thì vẫn mở trang sản phẩm như cũ", async ({ page }) => {
    await page.goto("/");
    await item(page, "明治おいしい牛乳 1L").click();
    await expect(page).toHaveURL(`/products/${milk}`);
  });

  test("Huỷ và bấm ra ngoài thì đóng menu", async ({ page }) => {
    await page.goto("/");
    await hold(page, "お茶 500ml");
    await menu(page).getByRole("button", { name: "Huỷ" }).click();
    await expect(menu(page)).toBeHidden();

    await item(page, "お茶 500ml").click({ button: "right" });
    await expect(menu(page)).toBeVisible();
    await menu(page).getByRole("button", { name: "Đóng" }).click({ position: { x: 10, y: 10 } });
    await expect(menu(page)).toBeHidden();
  });

  test("Sửa và Thêm giá mở đúng trang", async ({ page }) => {
    await page.goto("/");
    await hold(page, "明治おいしい牛乳 1L");
    await menu(page).getByRole("link", { name: "Sửa sản phẩm" }).click();
    await expect(page).toHaveURL(`/products/${milk}/edit`);

    await page.goto("/");
    await hold(page, "明治おいしい牛乳 1L");
    await menu(page).getByRole("link", { name: "Thêm giá" }).click();
    await expect(page).toHaveURL(`/products/${milk}/prices/new`);
  });

  test("bấm Huỷ ở hộp xác nhận thì không xoá", async ({ page }) => {
    await page.goto("/");
    await hold(page, "お茶 500ml");
    await menu(page).getByRole("button", { name: "Xoá sản phẩm" }).click();
    await answerConfirm(page, "Huỷ");
    await expect(menu(page)).toBeVisible();
    await expect(item(page, "お茶 500ml")).toHaveCount(1);
  });

  test("Xoá sản phẩm thì biến khỏi danh sách, xoá luôn giá, danh mục và cửa hàng trống", async ({ page }) => {
    await page.goto("/");
    await hold(page, "明治おいしい牛乳 1L");
    await menu(page).getByRole("button", { name: "Xoá sản phẩm" }).click();
    await answerConfirm(page, "Xoá", "明治おいしい牛乳 1L");

    await expect(item(page, "明治おいしい牛乳 1L")).toHaveCount(0);
    await expect(item(page, "お茶 500ml")).toHaveCount(1);
    await expect(menu(page)).toBeHidden();
    await expect(page).toHaveURL("/");

    const db = admin();
    expect((await db.from("prices").select("id")).data).toHaveLength(0);
    expect((await db.from("categories").select("id")).data).toHaveLength(0);
    // イオン chỉ có giá của sản phẩm vừa xoá → cửa hàng cũng bị xoá
    expect((await db.from("stores").select("id")).data).toHaveLength(0);
  });
});
