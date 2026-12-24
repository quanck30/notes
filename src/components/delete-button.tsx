"use client";

import { useFormStatus } from "react-dom";
import { useHydrationMarker } from "./use-hydration-marker";

function Button({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn-danger w-full">
      {pending ? "Đang xoá…" : label}
    </button>
  );
}

export function DeleteButton({
  action,
  label,
  confirmText,
}: {
  action: () => Promise<void>;
  label: string;
  confirmText: string;
}) {
  const formRef = useHydrationMarker<HTMLFormElement>();
  return (
    <form
      ref={formRef}
      data-hydrate=""
      action={action}
      onSubmit={(e) => {
        if (!confirm(confirmText)) e.preventDefault();
      }}
    >
      <Button label={label} />
    </form>
  );
}
