export function text(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

// "¥1,280" / "1280" / "１２８０" → 1280; rỗng → null
export function yenOrNull(fd: FormData, key: string) {
  const digits = text(fd, key)
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

// Escape ký tự đặc biệt của LIKE để tìm kiếm đúng chữ người dùng gõ
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}
