export const AUTH_COOKIE = "so-gia-auth";

// Token lưu trong cookie = SHA-256 của mật khẩu. Đổi APP_PASSWORD là mọi máy phải nhập lại.
export async function authToken() {
  const data = new TextEncoder().encode(`so-gia:${process.env.APP_PASSWORD ?? ""}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
