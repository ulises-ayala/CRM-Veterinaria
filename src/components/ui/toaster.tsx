"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      gap={10}
      offset={20}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-[0.9rem] !border !border-line !bg-surface !text-ink !shadow-md !font-sans !text-sm !p-4",
          title: "!font-semibold",
          description: "!text-ink-2",
          success: "[&_[data-icon]]:!text-ok",
          error: "[&_[data-icon]]:!text-danger",
          closeButton: "!bg-surface !border-line !text-ink-3",
        },
      }}
    />
  );
}
