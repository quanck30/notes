"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-3">
      <input
        type="password"
        name="password"
        autoFocus
        required
        placeholder="Mật khẩu"
        className="input"
      />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full">
        {pending ? "Đang vào…" : "Vào"}
      </button>
    </form>
  );
}
