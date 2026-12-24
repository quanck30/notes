import type { Page } from "@playwright/test";
import {
  admin,
  expect,
  fakeAi,
  lastAiRequest,
  PNG,
  priceRows,
  resetDb,
  seedProduct,
  seedStore,
  test,
  type FakeAi,
} from "./helpers";

test.describe.configure({ mode: "serial" });

let soap = 0;
test.beforeAll(async () => {
  await resetDb();
  soap = await seedProduct("Xà phòng", "Gia dụng");
  await seedStore("イオン 板橋店", "東京都板橋区");
  await seedStore("ライフ 中野店");
});

async function aiFill(page: Page, result: FakeAi | { status: number }) {
  await fakeAi(result);
  await page.getByTestId("ai-photo").setInputFiles(PNG);
  await expect(page.getByText("AI đang đọc ảnh…")).toBeHidden();
}

async function pickStore(page: Page, name: string) {
  await page.getByRole("button", { name: "Hiện danh sách gợi ý" }).click();
  await page.getByRole("option", { name: new RegExp(name) }).click();
}

async function productCount() {
  const { count } = await admin().from("products").select("*", { count: "exact", head: true });
  return count;
}

test.describe("Chụp để AI điền", () => {
  test("ảnh có giá: AI điền tên, danh mục, giá → lưu sản phẩm mới kèm giá", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, { name: "Sữa tươi", category: "Đồ uống", price: 258 });

    await expect(page.getByText("AI đã điền xong")).toBeVisible();
    await expect(page.locator("form img")).toBeVisible(); // ảnh vừa chụp thành ảnh sản phẩm
    await expect(page.getByLabel("Tên sản phẩm")).toHaveValue("Sữa tươi");
    await expect(page.getByLabel("Danh mục")).toHaveValue("Đồ uống");
    await expect(page.getByLabel("Giá (¥, đã có thuế)")).toHaveValue("258");

    // App gửi ảnh, quy tắc đặt tên, sản phẩm và danh mục đã có cho AI
    const req = await lastAiRequest();
    expect(req).toMatchObject({ model: "gemini-3.5-flash-lite", key: "fake-key", hasImage: true });
    expect(req.prompt).toContain(`- id ${soap}: Xà phòng (Gia dụng)`);
    expect(req.prompt).toContain("Danh mục đã có: Gia dụng");
    expect(req.system).toContain("KHÔNG ghi dung tích");

    await pickStore(page, "イオン 板橋店");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page).toHaveURL(/\/products\/\d+$/);
    await expect(page.getByRole("heading", { name: "Sữa tươi", level: 2 })).toBeVisible();
    await expect(page.getByText("Đồ uống")).toBeVisible();
    await expect(page.getByRole("img", { name: "Sữa tươi" })).toHaveAttribute("src", /product-images\/.+\.jpg$/);
    await expect(priceRows(page)).toHaveCount(1);
    await expect(priceRows(page).first()).toContainText("イオン 板橋店");
    await expect(priceRows(page).first()).toContainText("¥258");

    // Lần sau mở lại: cửa hàng lần trước đã điền sẵn
    await page.goto("/products/new");
    await expect(page.getByLabel("Cửa hàng")).toHaveValue("イオン 板橋店");
  });

  test("ảnh không có giá: báo tự nhập, nhập tay rồi lưu", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, { name: "Nước giặt", category: "Gia dụng", price: null });

    await expect(page.getByText("Ảnh không có giá, bạn nhập giá ở dưới nhé.")).toBeVisible();
    await expect(page.getByLabel("Giá (¥, đã có thuế)")).toHaveValue("");

    await pickStore(page, "ライフ 中野店");
    await page.getByLabel("Giá (¥, đã có thuế)").fill("398");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page.getByRole("heading", { name: "Nước giặt", level: 2 })).toBeVisible();
    await expect(priceRows(page).first()).toContainText("ライフ 中野店");
    await expect(priceRows(page).first()).toContainText("¥398");
  });

  test("không nhập giá thì chỉ lưu sản phẩm", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, { name: "Giấy vệ sinh", category: "Gia dụng", price: null });
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page.getByRole("heading", { name: "Giấy vệ sinh", level: 2 })).toBeVisible();
    await expect(page.getByText("Chưa có giá nào")).toBeVisible();
  });

  test("có giá mà chưa chọn cửa hàng thì báo", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, { name: "Trà xanh", category: "Đồ uống", price: 128 });
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByText("Chọn cửa hàng cho giá này")).toBeVisible();
    await expect(page).toHaveURL("/products/new");
  });

  test("AI nhận ra sản phẩm đã có: thêm giá vào sản phẩm đó, không tạo mới", async ({ page }) => {
    const before = await productCount();
    await page.goto("/products/new");
    await aiFill(page, { existingProductId: soap, name: "Xà phòng Kao", category: "Khác", price: 180 });

    await expect(page.getByText("Đã có sản phẩm Xà phòng")).toBeVisible();
    await expect(page.getByLabel("Tên sản phẩm")).toBeHidden();

    // Gõ tên cửa hàng mới → được lưu thành cửa hàng mới
    await page.getByLabel("Cửa hàng").fill("ドン・キホーテ");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page).toHaveURL(`/products/${soap}`);
    await expect(page.getByRole("heading", { name: "Xà phòng", level: 2 })).toBeVisible(); // giữ tên cũ
    await expect(priceRows(page).first()).toContainText("ドン・キホーテ");
    await expect(priceRows(page).first()).toContainText("¥180");
    expect(await productCount()).toBe(before);

    // Sản phẩm cũ chưa có ảnh → lấy ảnh vừa chụp
    await expect(page.getByRole("img", { name: "Xà phòng" })).toHaveAttribute("src", /product-images\/.+\.jpg$/);
  });

  test("AI nhận nhầm: bấm “Không phải” để tạo sản phẩm mới", async ({ page }) => {
    const before = await productCount();
    await page.goto("/products/new");
    await aiFill(page, { existingProductId: soap, name: "Xà phòng", category: "Gia dụng", price: null });

    await page.getByRole("button", { name: "Không phải, tạo sản phẩm mới" }).click();
    await expect(page.getByLabel("Tên sản phẩm")).toHaveValue("Xà phòng");
    await page.getByLabel("Tên sản phẩm").fill("Xà phòng rửa tay");
    await page.getByRole("button", { name: "Lưu" }).click();

    await expect(page.getByRole("heading", { name: "Xà phòng rửa tay", level: 2 })).toBeVisible();
    expect(await productCount()).toBe(before! + 1);
  });

  test("khuyến mãi và giá AI tự tính từ giá chưa thuế", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, {
      name: "Bánh mì",
      category: "Đồ ăn",
      price: 213,
      priceEstimated: true,
      onSale: true,
      originalPrice: 280,
      saleUntil: "2099-12-31",
    });

    await expect(page.getByText("AI tính từ giá chưa thuế, kiểm tra lại nhé.")).toBeVisible();
    await expect(page.getByLabel("Đang khuyến mãi")).toBeChecked();
    await expect(page.getByLabel("Giá gốc (¥)")).toHaveValue("280");
    await expect(page.getByLabel("Sale đến")).toHaveValue("2099-12-31");

    // Sửa giá thì bỏ dòng cảnh báo
    await page.getByLabel("Giá (¥, đã có thuế)").fill("214");
    await expect(page.getByText("AI tính từ giá chưa thuế")).toBeHidden();

    await pickStore(page, "イオン 板橋店");
    await page.getByRole("button", { name: "Lưu" }).click();
    const row = priceRows(page).first();
    await expect(row).toContainText("¥214");
    await expect(row).toContainText("¥280");
    await expect(row).toContainText("Sale đến 31/12");
  });

  test("AI lỗi: báo lỗi, vẫn nhập tay được", async ({ page }) => {
    await page.goto("/products/new");
    await aiFill(page, { status: 503 });

    await expect(page.locator("form").getByRole("alert")).toContainText("AI đang quá tải");
    // Đã thử cả model dự phòng
    expect((await lastAiRequest()).model).toBe("gemini-3.5-flash");
    await expect(page.locator("form img")).toBeVisible(); // ảnh vẫn giữ

    await page.getByLabel("Tên sản phẩm").fill("Dầu ăn");
    await page.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByRole("heading", { name: "Dầu ăn", level: 2 })).toBeVisible();
  });

  test("AI trả kết quả lạ thì không tin: id lạ bị bỏ, giá rác thành trống", async ({ page }) => {
    await page.goto("/products/new");
    await fakeAi({ existingProductId: 999999, name: "  Muối  ", category: "Gia vị", price: "abc" as unknown as number });
    await page.getByTestId("ai-photo").setInputFiles(PNG);
    await expect(page.getByLabel("Tên sản phẩm")).toHaveValue("Muối");
    await expect(page.getByLabel("Giá (¥, đã có thuế)")).toHaveValue("");
    await expect(page.getByText("Đã có sản phẩm")).toBeHidden();
  });
});
