// Quy tắc cho AI đọc ảnh sản phẩm + tem giá, và kiểm tra lại kết quả AI trả về.
// Tách riêng khỏi ai.ts để unit test được (không gọi mạng).

export type AiContext = {
  products: { id: number; name: string; category: string | null }[];
  categories: string[];
  today: string; // YYYY-MM-DD, để AI đoán năm của ngày hết sale
};

export type AiResult = {
  existingProductId: number | null;
  name: string;
  category: string;
  price: number | null;
  priceEstimated: boolean;
  onSale: boolean;
  originalPrice: number | null;
  saleUntil: string | null;
};

export const SYSTEM_INSTRUCTION = `Bạn giúp một người Việt sống ở Nhật ghi lại giá sản phẩm ở các cửa hàng.
Bạn nhận 1 ảnh chụp sản phẩm, có thể kèm tem giá / bảng giá trên kệ. Trả về JSON đúng khuôn.

TÊN SẢN PHẨM (name):
- Viết bằng tiếng Việt, ngắn gọn, chỉ nói đây là sản phẩm gì. Ví dụ: "Sữa tươi", "Kem chống nắng", "Thuốc dạ dày dạng viên", "Nước giặt".
- KHÔNG ghi dung tích, khối lượng, số lượng, số viên, kích cỡ (không "1L", "500ml", "30 viên").
- KHÔNG ghi tên hãng, TRỪ KHI danh sách sản phẩm đã có chứa một sản phẩm cùng loại nhưng khác hãng; khi đó thêm tên hãng viết bằng chữ Latin ở cuối để phân biệt, ví dụ "Sữa tươi Meiji".
- Không dùng chữ Nhật trong tên.

SẢN PHẨM ĐÃ CÓ (existingProductId):
- Nếu ảnh chụp đúng một sản phẩm trong danh sách đã có (cùng loại, và cùng hãng nếu tên có hãng), trả id của sản phẩm đó và dùng đúng tên đã có.
- Không chắc chắn thì trả null.

DANH MỤC (category):
- Ưu tiên chọn đúng một danh mục trong danh sách đã có.
- Chỉ đặt danh mục mới (tiếng Việt, 1–3 từ, ví dụ "Đồ uống", "Mỹ phẩm", "Thuốc") khi không danh mục nào hợp.

GIÁ (price, priceEstimated):
- Giá là số yên nguyên, đã gồm thuế (税込).
- Nếu tem có cả giá chưa thuế và giá có thuế, lấy giá có thuế.
- Nếu tem chỉ có giá chưa thuế (税抜, 本体価格, hoặc giá lớn kèm chữ 税別): tự tính giá có thuế. Đồ ăn, đồ uống (trừ rượu) nhân 1.08; mọi thứ khác nhân 1.10; làm tròn xuống. Khi đó priceEstimated = true.
- Không thấy giá của sản phẩm này trong ảnh thì price = null và priceEstimated = false. Không được đoán giá.

KHUYẾN MÃI (onSale, originalPrice, saleUntil):
- onSale = true nếu tem cho thấy đang giảm giá (giá gạch, 特価, セール, 割引, 値下げ, 赤札, % OFF...).
- originalPrice: giá trước khi giảm (đã gồm thuế, tính như trên), không thấy thì null.
- saleUntil: ngày hết khuyến mãi dạng YYYY-MM-DD nếu ghi trên tem (ví dụ "12/31まで"); thiếu năm thì chọn năm sao cho ngày đó không ở quá khứ so với hôm nay. Không thấy thì null.
- Không khuyến mãi thì onSale = false, originalPrice = null, saleUntil = null.`;

/** Khuôn JSON bắt Gemini trả về (OpenAPI schema của Gemini). */
export const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    existingProductId: { type: "INTEGER", nullable: true },
    name: { type: "STRING" },
    category: { type: "STRING" },
    price: { type: "INTEGER", nullable: true },
    priceEstimated: { type: "BOOLEAN" },
    onSale: { type: "BOOLEAN" },
    originalPrice: { type: "INTEGER", nullable: true },
    saleUntil: { type: "STRING", nullable: true },
  },
  required: ["existingProductId", "name", "category", "price", "priceEstimated", "onSale", "originalPrice", "saleUntil"],
  propertyOrdering: ["existingProductId", "name", "category", "price", "priceEstimated", "onSale", "originalPrice", "saleUntil"],
};

export function buildPrompt(ctx: AiContext) {
  const products = ctx.products.length
    ? ctx.products.map((p) => `- id ${p.id}: ${p.name}${p.category ? ` (${p.category})` : ""}`).join("\n")
    : "(chưa có)";
  const categories = ctx.categories.length ? ctx.categories.join(", ") : "(chưa có)";
  return `Hôm nay: ${ctx.today}

Sản phẩm đã có:
${products}

Danh mục đã có: ${categories}

Đọc ảnh và trả JSON.`;
}

function yen(v: unknown): number | null {
  if (typeof v === "string") {
    const digits = v.replace(/[^\d.]/g, "");
    v = digits ? Number(digits) : null;
  }
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
}

function isoDate(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : null;
}

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 100) : "");

/** Kiểm tra và chuẩn hoá kết quả AI: không tin mù quáng những gì AI trả. */
export function parseAiResult(raw: unknown, ctx: Pick<AiContext, "products">): AiResult {
  if (!raw || typeof raw !== "object") throw new Error("not an object");
  const r = raw as Record<string, unknown>;

  const id = typeof r.existingProductId === "number" ? r.existingProductId : Number(r.existingProductId);
  const existing = ctx.products.find((p) => p.id === id) ?? null;

  const price = yen(r.price);
  const onSale = r.onSale === true;
  return {
    existingProductId: existing?.id ?? null,
    // Sản phẩm đã có thì giữ đúng tên đã lưu
    name: existing?.name ?? clean(r.name),
    category: existing ? (existing.category ?? clean(r.category)) : clean(r.category),
    price,
    priceEstimated: price !== null && r.priceEstimated === true,
    onSale,
    originalPrice: onSale ? yen(r.originalPrice) : null,
    saleUntil: onSale ? isoDate(r.saleUntil) : null,
  };
}
