import type { Page } from "@playwright/test";
import { admin, expect, resetDb, seedProduct, test } from "./helpers";

test.beforeAll(resetDb);

async function pullDown(page: Page, distance: number) {
  await expect(page.locator("html[data-pull-to-refresh=on]")).toHaveCount(1);
  await page.evaluate((distance) => {
    const touch = (y: number) => new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y });
    const fire = (type: string, y: number) =>
      document.dispatchEvent(
        new TouchEvent(type, {
          touches: type === "touchend" ? [] : [touch(y)],
          changedTouches: [touch(y)],
          bubbles: true,
        }),
      );
    fire("touchstart", 100);
    for (let y = 100; y <= 100 + distance; y += 20) fire("touchmove", y);
    fire("touchend", 100 + distance);
  }, distance);
}

test.describe("Kéo xuống để tải lại (khi mở từ màn hình chính)", () => {
  test.beforeEach(async ({ page }) => {
    // Giả lập app mở từ màn hình chính
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  });

  test("kéo đủ xa thì tải dữ liệu mới", async ({ page }) => {
    const id = await seedProduct("Tên cũ");
    await page.goto("/");
    await expect(page.getByText("Tên cũ")).toBeVisible();

    await admin().from("products").update({ name: "Tên mới" }).eq("id", id);
    await pullDown(page, 200);
    await expect(page.getByText("Tên mới")).toBeVisible();
  });

  test("kéo ít thì không tải lại", async ({ page }) => {
    const id = await seedProduct("Chưa đổi");
    await page.goto("/");
    await expect(page.getByText("Chưa đổi")).toBeVisible();

    await admin().from("products").update({ name: "Đã đổi" }).eq("id", id);
    await pullDown(page, 60);
    await page.waitForTimeout(1500);
    await expect(page.getByText("Chưa đổi")).toBeVisible();
  });
});
