import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_COOKIE, authToken } from "@/lib/auth";
import { config, proxy } from "@/proxy";

beforeEach(() => vi.stubEnv("APP_PASSWORD", "test-pass"));

function request(path: string, cookie?: string) {
  const req = new NextRequest(new URL(path, "http://localhost:3000"));
  if (cookie !== undefined) req.cookies.set(AUTH_COOKIE, cookie);
  return req;
}

describe("proxy (chặn mật khẩu)", () => {
  it("chưa đăng nhập → chuyển về /login", async () => {
    const res = await proxy(request("/products/1"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("cookie sai → chuyển về /login", async () => {
    const res = await proxy(request("/", "sai"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("cookie đúng → cho qua", async () => {
    const res = await proxy(request("/", await authToken()));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("trang /login luôn mở được", async () => {
    const res = await proxy(request("/login"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("cookie cũ hết hiệu lực khi đổi APP_PASSWORD", async () => {
    const old = await authToken();
    vi.stubEnv("APP_PASSWORD", "mat-khau-moi");
    const res = await proxy(request("/", old));
    expect(res.status).toBe(307);
  });
});

describe("proxy matcher", () => {
  const re = new RegExp(`^${config.matcher[0]}$`);
  it.each(["/", "/login", "/products/1", "/products/1/prices/new"])("chạy cho trang %s", (p) => {
    expect(re.test(p)).toBe(true);
  });
  it.each(["/manifest.webmanifest", "/icon-192.png", "/apple-icon.png", "/_next/static/chunk.js"])(
    "bỏ qua file tĩnh %s (để cài PWA không cần mật khẩu)",
    (p) => {
      expect(re.test(p)).toBe(false);
    },
  );
});
