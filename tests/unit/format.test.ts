import { describe, expect, it } from "vitest";
import { dayMonth, mapsUrl, yen } from "@/lib/format";

describe("yen", () => {
  it("hiển thị ký hiệu ¥ và dấu phẩy hàng nghìn", () => {
    expect(yen(0)).toBe("¥0");
    expect(yen(258)).toBe("¥258");
    expect(yen(1280)).toBe("¥1,280");
    expect(yen(1234567)).toBe("¥1,234,567");
  });
});

describe("dayMonth", () => {
  it("đổi ngày dạng YYYY-MM-DD sang d/m", () => {
    expect(dayMonth("2026-12-31")).toBe("31/12");
    expect(dayMonth("2026-01-05")).toBe("5/1");
  });

  it("đổi timestamp sang d/m theo giờ máy", () => {
    const d = new Date(2026, 11, 22, 15, 30);
    expect(dayMonth(d.toISOString())).toBe("22/12");
  });
});

describe("mapsUrl", () => {
  it("tạo link Google Maps với địa chỉ đã mã hoá", () => {
    expect(mapsUrl("東京都新宿区 1-1")).toBe(
      "https://www.google.com/maps/search/?api=1&query=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%201-1",
    );
  });
});
