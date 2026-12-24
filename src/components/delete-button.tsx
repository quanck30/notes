"use client";

import { useTransition } from "react";
import { confirmDelete } from "./confirm-delete";
import { useHydrationMarker } from "./use-hydration-marker";
import { Wave } from "./wave";

export function DeleteButton({
  action,
  label,
  confirmTitle,
  confirmText,
}: {
  action: () => Promise<void>;
  label: string;
  confirmTitle: string;
  confirmText: string;
}) {
  const ref = useHydrationMarker<HTMLButtonElement>();
  const [pending, startTransition] = useTransition();
  return (
    <button
      ref={ref}
      data-hydrate=""
      type="button"
      disabled={pending}
      className="btn-danger w-full"
      onClick={async () => {
        if (await confirmDelete(confirmTitle, confirmText)) startTransition(action);
      }}
    >
      {pending ? (
        <span className="inline-flex items-center gap-2">
          <Wave />
          Đang xoá…
        </span>
      ) : (
        label
      )}
    </button>
  );
}
