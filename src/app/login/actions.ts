"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, authToken } from "@/lib/auth";
import type { FormState } from "@/lib/types";

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!process.env.APP_PASSWORD) return { error: "Chưa cấu hình APP_PASSWORD" };
  if (String(fd.get("password") ?? "") !== process.env.APP_PASSWORD) {
    return { error: "Sai mật khẩu" };
  }

  (await cookies()).set(AUTH_COOKIE, await authToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // nhớ 1 năm
  });
  redirect("/");
}
