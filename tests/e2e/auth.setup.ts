import { expect, test as setup } from "@playwright/test";

// Đăng nhập một lần, lưu cookie cho các test khác
setup("đăng nhập", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("Mật khẩu").fill(process.env.APP_PASSWORD!);
  await page.getByRole("button", { name: "Vào" }).click();
  await expect(page).toHaveURL("/");
  await page.context().storageState({ path: "tests/e2e/.auth/state.json" });
});
