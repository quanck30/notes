import { expect, test, addPrice, admin, fillPriceForm, priceRows, resetDb, seedProduct, answerConfirm } from "./helpers";

test.describe.configure({ mode: "serial" });

let milk = 0;
let tea = 0;

test.beforeAll(async () => {
  await resetDb();
  milk = await seedProduct("明治おいしい牛乳 1L");
  tea = await seedProduct("お茶 500ml");
});

test.describe("Giá theo cửa hàng", () => {
  test("thêm giá ở cửa hàng mới, có địa chỉ", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await page.getByRole("link", { name: "+ Thêm giá ở cửa hàng" }).click();
    await expect(page).toHaveURL(`/products/${milk}/prices/new`);

    await fillPriceForm(page, { store: "イオン 板橋店", address: "東京都板橋区徳丸2-6-1", price: "258" });
    await expect(page).toHaveURL(`/products/${milk}`);

    const row = priceRows(page).first();
    await expect(row).toContainText("イオン 板橋店");
    await expect(row).toContainText("¥258");
    await expect(row).not.toContainText("Rẻ nhất"); // chỉ có 1 cửa hàng thì không gắn nhãn
    await expect(page.getByRole("link", { name: "東京都板橋区徳丸2-6-1" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("東京都板橋区徳丸2-6-1"),
    );

    const { data } = await admin().from("stores").select("name, address");
    expect(data).toEqual([{ name: "イオン 板橋店", address: "東京都板橋区徳丸2-6-1" }]);
  });

  test("giá nhập có dấu phẩy, ký hiệu ¥ hay số full-width đều hiểu", async ({ page }) => {
    await addPrice(page, milk, { store: "Amazon", price: "¥1,280" });
    await expect(priceRows(page).filter({ hasText: "Amazon" })).toContainText("¥1,280");
    await addPrice(page, milk, { store: "Amazon", price: "１２８０" });
    await expect(priceRows(page).filter({ hasText: "Amazon" })).toContainText("¥1,280");
  });

  test("xếp từ rẻ đến đắt, gắn nhãn Rẻ nhất, trang chủ hiện giá rẻ nhất", async ({ page }) => {
    await addPrice(page, milk, { store: "業務スーパー 新宿店", address: "東京都新宿区新宿5-17-6", price: "228" });

    const rows = priceRows(page);
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText("業務スーパー 新宿店");
    await expect(rows.nth(0)).toContainText("Rẻ nhất");
    await expect(rows.nth(1)).toContainText("イオン 板橋店");
    await expect(rows.nth(2)).toContainText("Amazon");
    await expect(rows.nth(1)).not.toContainText("Rẻ nhất");

    await page.goto("/");
    const item = page.getByRole("link", { name: /明治おいしい牛乳/ });
    await expect(item).toContainText("¥228");
    await expect(item).toContainText("業務スーパー 新宿店");
    await expect(item).toContainText("3 cửa hàng");
  });

  test("sản phẩm khác: gợi ý cửa hàng đã lưu và tự điền địa chỉ", async ({ page }) => {
    await page.goto(`/products/${tea}/prices/new`);
    // Bấm ▾ thì hiện các cửa hàng đã lưu, chọn một cái
    await page.getByRole("button", { name: "Hiện danh sách gợi ý" }).click();
    await expect(page.getByRole("option")).toHaveCount(3);
    await page.getByRole("option", { name: /イオン 板橋店/ }).click();
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(page.getByLabel("Cửa hàng")).toHaveValue("イオン 板橋店");
    await expect(page.getByLabel("Địa chỉ")).toHaveValue("東京都板橋区徳丸2-6-1");
    await expect(page.getByText("Cửa hàng đã lưu")).toBeVisible();

    // Gõ tên mới thì không còn là cửa hàng đã lưu
    await page.getByLabel("Cửa hàng").fill("ローソン");
    await expect(page.getByText("Cửa hàng đã lưu")).toBeHidden();
    await expect(page.getByText("Cửa hàng mới — sẽ được lưu lại")).toBeVisible();

    // Gõ một phần tên thì danh sách lọc theo chữ đã gõ
    await page.getByLabel("Cửa hàng").fill("スーパー");
    await expect(page.getByRole("option")).toHaveCount(1);
    await expect(page.getByRole("option")).toContainText("業務スーパー 新宿店");

    await page.getByLabel("Cửa hàng").fill("イオン 板橋店");
    await page.getByLabel("Giá (¥, đã có thuế)").fill("98");
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page).toHaveURL(`/products/${tea}`);
    await expect(priceRows(page).first()).toContainText("東京都板橋区徳丸2-6-1");

    // Không tạo cửa hàng trùng
    const { count } = await admin().from("stores").select("*", { count: "exact", head: true });
    expect(count).toBe(3);
  });

  test("sửa địa chỉ cửa hàng thì cập nhật cho mọi sản phẩm", async ({ page }) => {
    await addPrice(page, tea, { store: "イオン 板橋店", address: "東京都板橋区 (địa chỉ mới)", price: "98" });
    await page.goto(`/products/${milk}`);
    await expect(priceRows(page).filter({ hasText: "イオン 板橋店" })).toContainText("東京都板橋区 (địa chỉ mới)");
  });

  test("thêm giá cho cửa hàng đã có thì ghi đè giá cũ", async ({ page }) => {
    await addPrice(page, milk, { store: "イオン 板橋店", price: "198" });
    const rows = priceRows(page);
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText("イオン 板橋店");
    await expect(rows.nth(0)).toContainText("¥198");
    await expect(rows.nth(0)).toContainText("Rẻ nhất");
  });

  test("sửa giá: bấm vào dòng, form có sẵn dữ liệu, lưu giá mới", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await priceRows(page).filter({ hasText: "Amazon" }).getByRole("link", { name: "¥1,280" }).click();
    await expect(page).toHaveURL(/\/prices\/\d+\/edit$/);
    await expect(page.getByLabel("Cửa hàng")).toHaveValue("Amazon");
    await expect(page.getByLabel("Giá (¥, đã có thuế)")).toHaveValue("1280");

    await page.getByLabel("Giá (¥, đã có thuế)").fill("150");
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page).toHaveURL(`/products/${milk}`);
    await expect(priceRows(page).first()).toContainText("Amazon");
    await expect(priceRows(page).first()).toContainText("¥150");
  });

  test("sửa sang cửa hàng đã có giá thì báo lỗi, không mất dữ liệu", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await priceRows(page).filter({ hasText: "Amazon" }).getByRole("link").first().click();
    await page.getByLabel("Cửa hàng").fill("イオン 板橋店");
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page.getByText("Sản phẩm này đã có giá ở “イオン 板橋店” rồi")).toBeVisible();

    await page.goto(`/products/${milk}`);
    await expect(priceRows(page)).toHaveCount(3);
  });

  test("khuyến mãi: giá gốc gạch ngang và ngày hết sale", async ({ page }) => {
    await addPrice(page, milk, {
      store: "業務スーパー 新宿店",
      price: "228",
      sale: { original: "278", until: "2099-12-31" },
    });
    const row = priceRows(page).filter({ hasText: "業務スーパー 新宿店" });
    await expect(row).toContainText("Sale đến 31/12");
    await expect(row.locator(".line-through")).toHaveText("¥278");
  });

  test("khuyến mãi đã qua ngày thì ghi là hết", async ({ page }) => {
    await addPrice(page, milk, { store: "業務スーパー 新宿店", price: "228", sale: { until: "2020-01-15" } });
    await expect(priceRows(page).filter({ hasText: "業務スーパー 新宿店" })).toContainText("Sale (hết 15/1)");
  });

  test("bỏ tick khuyến mãi thì xoá thông tin sale", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await priceRows(page).filter({ hasText: "業務スーパー 新宿店" }).getByRole("link").first().click();
    await expect(page.getByLabel("Đang khuyến mãi")).toBeChecked();
    await page.getByLabel("Đang khuyến mãi").uncheck();
    await expect(page.getByLabel("Giá gốc (¥)")).toBeHidden();
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page).toHaveURL(`/products/${milk}`);

    const row = priceRows(page).filter({ hasText: "業務スーパー 新宿店" });
    await expect(row).not.toContainText("Sale");
    await expect(row.locator(".line-through")).toHaveCount(0);
  });

  test("link và ghi chú hiện dưới cửa hàng", async ({ page }) => {
    await addPrice(page, milk, {
      store: "Amazon",
      price: "150",
      url: "https://www.amazon.co.jp/dp/TEST",
      note: "Mua thùng 6 hộp",
    });
    const row = priceRows(page).filter({ hasText: "Amazon" });
    await expect(row).toContainText("Mua thùng 6 hộp");
    await expect(row.getByRole("link", { name: "Mở link ↗" })).toHaveAttribute("href", "https://www.amazon.co.jp/dp/TEST");
    await expect(row).toContainText("cập nhật");
  });

  test("cửa hàng không có địa chỉ thì hiện —", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await expect(priceRows(page).filter({ hasText: "Amazon" })).toContainText("—");
  });

  test("xoá giá ở một cửa hàng", async ({ page }) => {
    await page.goto(`/products/${milk}`);
    await priceRows(page).filter({ hasText: "Amazon" }).getByRole("link").first().click();
    await page.getByRole("button", { name: "Xoá giá ở cửa hàng này" }).click();
    await answerConfirm(page, "Xoá", "Amazon");
    await expect(page).toHaveURL(`/products/${milk}`);
    await expect(priceRows(page)).toHaveCount(2);
    await expect(priceRows(page).filter({ hasText: "Amazon" })).toHaveCount(0);

    // Amazon không còn giá của sản phẩm nào → cửa hàng bị xoá, không hiện trong gợi ý nữa
    const { data } = await admin().from("stores").select("name").eq("name", "Amazon");
    expect(data).toHaveLength(0);
  });

  test("xoá giá mà cửa hàng vẫn còn giá của sản phẩm khác thì giữ cửa hàng", async ({ page }) => {
    // イオン 板橋店 có giá của cả sữa và trà
    await page.goto(`/products/${milk}`);
    await priceRows(page).filter({ hasText: "イオン 板橋店" }).getByRole("link").first().click();
    await page.getByRole("button", { name: "Xoá giá ở cửa hàng này" }).click();
    await answerConfirm(page, "Xoá", "イオン 板橋店");
    await expect(priceRows(page).filter({ hasText: "イオン 板橋店" })).toHaveCount(0);

    const { data } = await admin().from("stores").select("name").eq("name", "イオン 板橋店");
    expect(data).toHaveLength(1);

    await page.goto(`/products/${milk}/prices/new`);
    await page.getByRole("button", { name: "Hiện danh sách gợi ý" }).click();
    await expect(page.getByRole("option", { name: /イオン 板橋店/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /Amazon/ })).toHaveCount(0);
  });

  test("bỏ trống tên cửa hàng hoặc giá thì không lưu", async ({ page }) => {
    await page.goto(`/products/${milk}/prices/new`);
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page).toHaveURL(`/products/${milk}/prices/new`);
    expect(await page.getByLabel("Cửa hàng").evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);

    await page.getByLabel("Cửa hàng").fill("ローソン");
    await page.getByLabel("Giá (¥, đã có thuế)").fill("abc"); // không có số → server báo lỗi
    await page.getByRole("button", { name: "Lưu giá" }).click();
    await expect(page.getByText("Nhập giá", { exact: true })).toBeVisible();
  });
});
