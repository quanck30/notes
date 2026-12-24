import { describe, expect, it } from "vitest";
import { buildPrompt, parseAiResult, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION } from "@/lib/ai-rules";

const ctx = {
  products: [
    { id: 7, name: "Kem chống nắng", category: "Mỹ phẩm" },
    { id: 9, name: "Thuốc dạ dày dạng viên", category: null },
  ],
  categories: ["Mỹ phẩm", "Thuốc"],
  today: "2026-12-24",
};

const base = {
  existingProductId: null,
  name: "Sữa tươi",
  category: "Đồ uống",
  price: 258,
  priceEstimated: false,
  onSale: false,
  originalPrice: null,
  saleUntil: null,
};

describe("quy tắc gửi cho AI", () => {
  it("dặn tên tiếng Việt, không dung tích, chỉ thêm hãng khi cần", () => {
    expect(SYSTEM_INSTRUCTION).toContain("tiếng Việt");
    expect(SYSTEM_INSTRUCTION).toContain("KHÔNG ghi dung tích");
    expect(SYSTEM_INSTRUCTION).toContain("KHÔNG ghi tên hãng, TRỪ KHI");
    expect(SYSTEM_INSTRUCTION).toContain("税込");
  });

  it("gửi kèm ngày hôm nay, sản phẩm và danh mục đã có", () => {
    const p = buildPrompt(ctx);
    expect(p).toContain("2026-12-24");
    expect(p).toContain("- id 7: Kem chống nắng (Mỹ phẩm)");
    expect(p).toContain("- id 9: Thuốc dạ dày dạng viên\n");
    expect(p).toContain("Danh mục đã có: Mỹ phẩm, Thuốc");
  });

  it("chưa có gì thì ghi (chưa có)", () => {
    const p = buildPrompt({ products: [], categories: [], today: "2026-12-24" });
    expect(p.match(/\(chưa có\)/g)).toHaveLength(2);
  });

  it("khuôn JSON bắt buộc đủ mọi trường", () => {
    expect(RESPONSE_SCHEMA.required.sort()).toEqual(Object.keys(RESPONSE_SCHEMA.properties).sort());
  });
});

describe("parseAiResult", () => {
  it("kết quả đúng khuôn thì giữ nguyên", () => {
    expect(parseAiResult(base, ctx)).toEqual(base);
  });

  it("giá dạng chuỗi hoặc số lẻ thì đổi thành số yên nguyên", () => {
    expect(parseAiResult({ ...base, price: "¥1,280" }, ctx).price).toBe(1280);
    expect(parseAiResult({ ...base, price: 258.9 }, ctx).price).toBe(258);
  });

  it("giá rỗng, âm hoặc vô nghĩa thì là null, và bỏ đánh dấu ước tính", () => {
    for (const price of ["", -5, "abc", null, undefined]) {
      const r = parseAiResult({ ...base, price, priceEstimated: true }, ctx);
      expect(r.price).toBeNull();
      expect(r.priceEstimated).toBe(false);
    }
  });

  it("nhận ra sản phẩm đã có thì dùng đúng tên và danh mục đã lưu", () => {
    const r = parseAiResult({ ...base, existingProductId: 7, name: "Kem chống nắng Biore", category: "X" }, ctx);
    expect(r).toMatchObject({ existingProductId: 7, name: "Kem chống nắng", category: "Mỹ phẩm" });
  });

  it("id không có trong danh sách thì bỏ qua", () => {
    const r = parseAiResult({ ...base, existingProductId: 999 }, ctx);
    expect(r.existingProductId).toBeNull();
    expect(r.name).toBe("Sữa tươi");
  });

  it("không khuyến mãi thì bỏ giá gốc và ngày hết sale", () => {
    const r = parseAiResult({ ...base, onSale: false, originalPrice: 300, saleUntil: "2026-12-31" }, ctx);
    expect(r).toMatchObject({ onSale: false, originalPrice: null, saleUntil: null });
  });

  it("khuyến mãi: giữ ngày hợp lệ, bỏ ngày sai", () => {
    const ok = parseAiResult({ ...base, onSale: true, originalPrice: "298", saleUntil: "2026-12-31" }, ctx);
    expect(ok).toMatchObject({ onSale: true, originalPrice: 298, saleUntil: "2026-12-31" });
    for (const saleUntil of ["2026-02-30", "12/31", "2026-13-01", 20261231]) {
      expect(parseAiResult({ ...base, onSale: true, saleUntil }, ctx).saleUntil).toBeNull();
    }
  });

  it("tên có khoảng trắng thừa thì gọn lại, quá dài thì cắt", () => {
    expect(parseAiResult({ ...base, name: "  Sữa   tươi \n" }, ctx).name).toBe("Sữa tươi");
    expect(parseAiResult({ ...base, name: "a".repeat(300) }, ctx).name).toHaveLength(100);
  });

  it("thiếu trường thì dùng giá trị trống, không phải lỗi", () => {
    expect(parseAiResult({}, ctx)).toEqual({ ...base, name: "", category: "", price: null });
  });

  it("không phải object thì báo lỗi", () => {
    expect(() => parseAiResult("text", ctx)).toThrow();
    expect(() => parseAiResult(null, ctx)).toThrow();
  });
});
