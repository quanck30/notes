import { describe, expect, it } from "vitest";
import { likePattern, text, yenOrNull } from "@/lib/form";

function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("text", () => {
  it("bỏ khoảng trắng hai đầu", () => {
    expect(text(form({ name: "  牛乳 1L  " }), "name")).toBe("牛乳 1L");
  });
  it("trả chuỗi rỗng khi không có trường", () => {
    expect(text(form({}), "name")).toBe("");
  });
});

describe("yenOrNull", () => {
  it.each([
    ["258", 258],
    ["1,280", 1280],
    ["¥1,280", 1280],
    ["1280円", 1280],
    [" 300 ", 300],
    ["１２８０", 1280], // số full-width khi gõ bằng bàn phím Nhật
    ["0", 0],
  ])("%s → %d", (input, expected) => {
    expect(yenOrNull(form({ price: input }), "price")).toBe(expected);
  });

  it.each([[""], ["abc"], ["¥"]])("“%s” → null", (input) => {
    expect(yenOrNull(form({ price: input }), "price")).toBeNull();
  });

  it("trả null khi không có trường", () => {
    expect(yenOrNull(form({}), "price")).toBeNull();
  });
});

describe("likePattern", () => {
  it("bọc % hai đầu", () => {
    expect(likePattern("牛乳")).toBe("%牛乳%");
  });
  it("escape % _ \\ để tìm đúng chữ", () => {
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});
