// Server Gemini giả cho test chức năng: không gọi Google, không cần key thật.
// Test đặt câu trả lời tiếp theo qua POST /__next, xem yêu cầu gần nhất qua GET /__last.
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_GEMINI_PORT ?? 3101);
let next = { status: 200, result: null };
let last = null;

const readBody = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
  });

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.url === "/__health") return send(200, { ok: true });
  if (req.url === "/__next" && req.method === "POST") {
    next = JSON.parse(await readBody(req));
    return send(200, { ok: true });
  }
  if (req.url === "/__last") return send(200, last);

  const m = req.url?.match(/^\/v1beta\/models\/([^:]+):generateContent$/);
  if (m && req.method === "POST") {
    const body = JSON.parse(await readBody(req));
    last = {
      model: m[1],
      key: req.headers["x-goog-api-key"],
      prompt: body.contents?.[0]?.parts?.find((p) => p.text)?.text,
      hasImage: !!body.contents?.[0]?.parts?.find((p) => p.inlineData?.data),
      system: body.systemInstruction?.parts?.[0]?.text,
    };
    if (next.status !== 200) return send(next.status, { error: { message: "fake error" } });
    return send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(next.result) }] } }] });
  }
  send(404, { error: "not found" });
}).listen(PORT, () => console.log(`fake gemini on ${PORT}`));
