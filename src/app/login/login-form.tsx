"use client";

import { useActionState } from "react";
import { login } from "./actions";
import { useHydrationMarker } from "@/components/use-hydration-marker";
import { Wave } from "@/components/wave";

export function LoginForm() {
  const formRef = useHydrationMarker<HTMLFormElement>();
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form ref={formRef} data-hydrate="" action={action} className="space-y-3">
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
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Wave />
            Đang vào…
          </span>
        ) : (
          "Vào"
        )}
      </button>
    </form>
  );
}
