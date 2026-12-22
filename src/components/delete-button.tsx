"use client";

import { useFormStatus } from "react-dom";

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
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(confirmText)) e.preventDefault();
      }}
    >
      <Button label={label} />
    </form>
  );
}
