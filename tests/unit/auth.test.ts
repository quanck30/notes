import { afterEach, describe, expect, it, vi } from "vitest";
import { authToken } from "@/lib/auth";

afterEach(() => vi.unstubAllEnvs());

describe("authToken", () => {
  it("là SHA-256 hex, cùng mật khẩu cho cùng token", async () => {
    vi.stubEnv("APP_PASSWORD", "abc");
    const a = await authToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await authToken()).toBe(a);
  });

  it("đổi mật khẩu thì token đổi (mọi máy phải đăng nhập lại)", async () => {
    vi.stubEnv("APP_PASSWORD", "abc");
    const a = await authToken();
    vi.stubEnv("APP_PASSWORD", "xyz");
    expect(await authToken()).not.toBe(a);
  });

  it("không chứa mật khẩu gốc", async () => {
    vi.stubEnv("APP_PASSWORD", "mat-khau-bi-mat");
    expect(await authToken()).not.toContain("mat-khau-bi-mat");
  });
});
