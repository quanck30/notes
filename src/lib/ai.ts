import "server-only";
import { buildPrompt, parseAiResult, RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, type AiContext, type AiResult } from "./ai-rules";

const DEFAULT_BASE = "https://generativelanguage.googleapis.com";
// lite: nhanh (~6–12 giây), đọc tem giá và đặt tên tốt như bản thường khi thử với ảnh thật.
// Bản thường dùng khi lite bị quá tải.
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.5-flash";

export class AiError extends Error {}

// Quá tải / lỗi tạm thời bên Google → thử model khác
const RETRYABLE = new Set([429, 500, 503, 504]);

/** Gửi ảnh cho Gemini, nhận lại tên, danh mục, giá… theo khuôn đã định. */
export async function readProductPhoto(image: Blob, context: AiContext): Promise<AiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("Chưa cấu hình GEMINI_API_KEY");

  const base = process.env.GEMINI_BASE_URL || DEFAULT_BASE;
  const models = [...new Set([process.env.GEMINI_MODEL || DEFAULT_MODEL, FALLBACK_MODEL])];
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: image.type || "image/jpeg", data: Buffer.from(await image.arrayBuffer()).toString("base64") } },
          { text: buildPrompt(context) },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: RESPONSE_SCHEMA },
  });

  let res: Response | undefined;
  for (const model of models) {
    try {
      res = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body,
        signal: AbortSignal.timeout(40_000),
      });
    } catch (e) {
      console.error("Gemini", model, e);
      res = undefined;
      continue; // hết giờ / lỗi mạng → thử model sau
    }
    if (res.ok || !RETRYABLE.has(res.status)) break;
    console.error("Gemini", model, res.status, (await res.text().catch(() => "")).slice(0, 300));
  }

  if (!res) throw new AiError("AI không trả lời kịp");
  if (!res.ok) {
    if (RETRYABLE.has(res.status)) throw new AiError("AI đang quá tải, thử lại sau ít phút");
    console.error("Gemini", res.status, (await res.text().catch(() => "")).slice(0, 500));
    throw new AiError(`AI lỗi (${res.status})`);
  }

  const json = await res.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.find((p: { text?: string }) => p.text)?.text;
  if (!text) throw new AiError("AI không trả lời");
  try {
    return parseAiResult(JSON.parse(text), context);
  } catch {
    throw new AiError("AI trả lời không đúng khuôn");
  }
}
