import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authToken } from "@/lib/auth";

// Chặn mọi trang (kể cả Server Actions) nếu chưa nhập mật khẩu chung
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/login") return NextResponse.next();

  if (request.cookies.get(AUTH_COOKIE)?.value !== (await authToken())) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Không chặn file tĩnh, icon và manifest (điện thoại tải chúng khi cài app, có thể không kèm cookie)
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
