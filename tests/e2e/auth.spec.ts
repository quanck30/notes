import { expect, test } from "@playwright/test";

// File này test khi CHƯA đăng nhập
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Mật khẩu chung", () => {
  test("chưa đăng nhập thì mọi trang chuyển về /login", async ({ page }) => {
    for (const path of ["/", "/products/new", "/products/1"]) {
      await page.goto(path);
      await expect(page).toHaveURL("/login");
    }
    await expect(page.getByText("Nhập mật khẩu để vào")).toBeVisible();
  });

  test("sai mật khẩu thì báo lỗi và không vào được", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Mật khẩu").fill("sai-mat-khau");
    await page.getByRole("button", { name: "Vào" }).click();
    await expect(page.getByText("Sai mật khẩu")).toBeVisible();
    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });

  test("đúng mật khẩu thì vào trang chủ và được nhớ lại", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Mật khẩu").fill(process.env.APP_PASSWORD!);
    await page.getByRole("button", { name: "Vào" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "So giá" })).toBeVisible();

    const cookie = (await page.context().cookies()).find((c) => c.name === "so-gia-auth");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie!.expires * 1000 - Date.now()).toBeGreaterThan(300 * 24 * 3600 * 1000); // ~1 năm

    await page.reload();
    await expect(page).toHaveURL("/");
  });
});

test.describe("PWA", () => {
  test("manifest và icon tải được khi chưa đăng nhập", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({ name: "So giá", short_name: "So giá", display: "standalone", start_url: "/" });

    for (const icon of manifest.icons as { src: string }[]) {
      const r = await request.get(icon.src);
      expect(r.ok(), icon.src).toBe(true);
      expect(r.headers()["content-type"]).toBe("image/png");
    }
    expect((await request.get("/apple-icon.png")).ok()).toBe(true);
  });

  test("trang có thẻ manifest và khai báo cho iPhone", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "So giá");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });
});
